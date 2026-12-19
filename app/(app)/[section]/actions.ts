"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getResource } from "@/lib/resources";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid, validate } from "@/lib/validate";
import { addPlantCertificate } from "@/lib/plantCerts";

export type SaveState = { error?: string } | undefined;

// Turns database refusals into plain English.
function friendly(message: string, code?: string) {
  if (code === "PGRST116") return "Not found, or you don't have permission to change it.";
  if (code === "42501") return "You don't have permission to do that.";
  if (code === "23503") return "That links to a record that doesn't exist (or belongs to someone else), or other records still depend on this one.";
  if (message.includes("Your plan includes") || message.includes("completed and locked")) return message;
  if (code === "23514") return "Some of the details aren't allowed — please check dates and amounts.";
  return `Couldn't save: ${message}`;
}

/** Create (id = null) or update a record in any section. Section and id are bound on the server, not sent by the browser. */
export async function saveRecord(section: string, id: string | null, _: SaveState, fd: FormData): Promise<SaveState> {
  const r = getResource(section);
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!r || !business || (id && !isUuid(id))) return { error: "Not found." };
  if (!r.editRoles.includes(me.member!.role)) return { error: "You don't have permission to do that." };

  // Hidden fields aren't on this form, so leave whatever is stored untouched.
  const result = validate(r.fields.filter((f) => !f.formHidden), (name) => fd.get(name)?.toString() ?? null);
  if ("error" in result) return result;

  const supabase = await createClient();
  const query = id
    ? supabase.from(r.table).update(result.row).eq("id", id).select("id").single()
    : supabase.from(r.table).insert({ ...result.row, business_id: business.id }).select("id").single();
  const { data, error } = await query;
  if (error || !data) return { error: error ? friendly(error.message, error.code) : "Not found." };

  // A new machine or kit item can come with its certificate (Add form, or a scanned certificate). The record is saved even if an upload fails.
  let failed = false;
  if ((section === "plant" || section === "kit") && !id) {
    for (const kind of ["inspection"] as const) {
      const file = fd.get(`cert_${kind}`);
      if (!(file instanceof File) || file.size === 0) continue;
      const problem = await addPlantCertificate(supabase, business.id, section === "plant" ? { plant_id: data.id } : { kit_id: data.id }, kind, file, String(fd.get(`cert_${kind}_expires`) ?? ""), String(fd.get(`cert_${kind}_title`) ?? ""));
      if (problem) failed = true;
    }
  }

  revalidatePath(`/${section}`);
  redirect(`/${section}/${data.id}${failed ? "?upload=failed" : ""}`);
}

export async function archiveRecord(section: string, id: string, archived: boolean) {
  const r = getResource(section);
  if (!r?.archivable || !isUuid(id)) return;
  const supabase = await createClient();
  await supabase.from(r.table).update({ archived }).eq("id", id);
  revalidatePath(`/${section}`);
  revalidatePath(`/${section}/${id}`);
}

export async function deleteRecord(section: string, id: string): Promise<SaveState> {
  const r = getResource(section);
  if (!r || !isUuid(id)) return { error: "Not found." };
  const supabase = await createClient();
  const { error } = await supabase.from(r.table).delete().eq("id", id);
  if (error?.code === "23503" || error?.code === "23514") return { error: `Can't delete: this ${r.singular} still has jobs, payments, CIS records or invoices linked to it.${r.archivable ? " Use Archive instead to hide it." : ""}` };
  if (error) return { error: friendly(error.message, error.code) };
  revalidatePath(`/${section}`);
  redirect(`/${section}`);
}
