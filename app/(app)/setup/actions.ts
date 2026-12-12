"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { checkSetup } from "@/lib/setup";
import { createClient, getCurrentMember } from "@/lib/supabase/server";

export type SetupState = { error?: string } | undefined;

export async function completeSetup(_: SetupState, fd: FormData): Promise<SetupState> {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business || me!.member!.role !== "owner") return { error: "Only the business owner can do this." };
  const get = (k: string) => String(fd.get(k) ?? "");
  const result = checkSetup({
    email: get("email"), phone: get("phone"), address: get("address"),
    company_number: get("company_number"), no_company: fd.get("no_company") === "on",
    vat_number: get("vat_number"), no_vat: fd.get("no_vat") === "on",
  });
  if ("error" in result) return result;
  const supabase = await createClient();
  const { data, error } = await supabase.from("businesses").update({ ...result.row, setup_completed_at: new Date().toISOString() }).eq("id", business.id).select("id");
  if (error || !data?.length) return { error: "Couldn't save. Please try again." };
  revalidatePath("/", "layout");
  redirect("/dashboard");
}
