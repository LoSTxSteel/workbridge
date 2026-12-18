"use server";

import { revalidatePath } from "next/cache";
import { IMPORTABLE, importFields, normaliseName, prepareImport } from "@/lib/importer";
import { RESOURCES, type Resource, type SectionKey } from "@/lib/resources";
import { adminClient } from "@/lib/supabase/admin";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

type Db = Awaited<ReturnType<typeof createClient>>;

export type ImportState =
  | {
      error?: string;
      preview?: {
        matched: { column: string; field: string }[];
        ignored: string[];
        missingRequired: string[];
        ready: number;
        sample: Record<string, string>[];
        bad: { line: number; error: string }[];
        duplicates: { line: number; title: string }[];
      };
      done?: { added: number; skipped: number };
    }
  | undefined;

const MAX_TEXT = 3_000_000;

/** Shared by both steps: checks permission, loads names already saved, and works out the rows. Never trusts the browser. */
async function prepare(section: string, fd: FormData) {
  if (!IMPORTABLE.includes(section as SectionKey)) return { error: "That can't be imported." } as const;
  const r = RESOURCES[section as SectionKey] as Resource;
  const text = String(fd.get("data") ?? "");
  if (!text.trim()) return { error: "Choose a file or paste your spreadsheet first." } as const;
  if (text.length > MAX_TEXT) return { error: "That file is too big. Please split it into smaller files (up to 2,000 rows each)." } as const;

  // Worksbridge support importing for a firm: only while that firm has let support in (the database decides).
  // Writes then use the server key, so every read and write below is pinned to that one firm.
  const supportFor = String(fd.get("support_business") ?? "");
  let businessId: string;
  let supabase: Db;
  if (supportFor) {
    if (!isUuid(supportFor)) return { error: "Not found." } as const;
    const { data: ok } = await (await createClient()).rpc("support_can_edit", { bid: supportFor });
    const admin = adminClient();
    if (ok !== true || !admin) return { error: "This firm hasn't let support in, or it has expired. Ask the owner to allow support access in Settings." } as const;
    businessId = supportFor;
    supabase = admin as unknown as Db;
  } else {
    const me = await getCurrentMember();
    const business = me?.member?.business;
    if (!business || !r.editRoles.includes(me.member!.role)) return { error: "You don't have permission to import this." } as const;
    businessId = business.id;
    supabase = await createClient();
  }

  const nameMap = async (s: SectionKey) => {
    const t = RESOURCES[s] as Resource;
    const { data } = await supabase.from(t.table).select(`id, ${t.titleField}`).eq("business_id", businessId).limit(10000);
    return new Map(((data ?? []) as unknown as Record<string, string>[]).filter((d) => d[t.titleField]).map((d) => [normaliseName(d[t.titleField]), d.id]));
  };
  const refSections = [...new Set(importFields(r).filter((f) => f.ref).map((f) => f.ref!))];
  const [existing, ...refMaps] = await Promise.all([nameMap(section as SectionKey), ...refSections.map(nameMap)]);
  const refs = Object.fromEntries(refSections.map((s, i) => [s, refMaps[i]]));
  const result = prepareImport(section as SectionKey, text, refs, new Set(existing.keys()));
  return { result, r, supabase, businessId, supportFor } as const;
}

export async function previewImport(section: string, _: ImportState, fd: FormData): Promise<ImportState> {
  const p = await prepare(section, fd);
  if ("error" in p) return { error: p.error };
  const { result, r } = p;
  if ("error" in result) return { error: result.error };
  const fields = importFields(r);
  const show = (v: unknown, name: string) => {
    const f = fields.find((x) => x.name === name)!;
    if (v === null || v === undefined || v === "") return "";
    if (f.type === "select") return f.options?.find((o) => o.value === v)?.label ?? String(v);
    if (f.type === "ref") return "✓ linked";
    return String(v);
  };
  return {
    preview: {
      matched: fields.filter((f) => result.mapping[f.name] >= 0).map((f) => ({ column: result.headers[result.mapping[f.name]], field: f.label })),
      ignored: result.ignored,
      missingRequired: result.missingRequired,
      ready: result.good.length,
      sample: result.good.slice(0, 5).map((g) => Object.fromEntries(fields.filter((f) => result.mapping[f.name] >= 0).map((f) => [f.label, show(g.row[f.name], f.name)]))),
      bad: result.bad.slice(0, 50),
      duplicates: result.duplicates.slice(0, 50),
    },
  };
}

export async function runImport(section: string, _: ImportState, fd: FormData): Promise<ImportState> {
  const p = await prepare(section, fd);
  if ("error" in p) return { error: p.error };
  const { result, r, supabase, businessId, supportFor } = p;
  if ("error" in result) return { error: result.error };
  if (result.missingRequired.length || result.good.length === 0) return { error: "There's nothing ready to import. Check the problems listed and try again." };

  // Saved in batches; the database still checks permissions, plan limits and links for every row.
  let added = 0;
  for (let i = 0; i < result.good.length; i += 500) {
    const batch = result.good.slice(i, i + 500).map((g) => ({ ...g.row, business_id: businessId }));
    const { error } = await supabase.from(r.table).insert(batch);
    if (error) {
      const why = error.message.includes("Your plan includes") ? error.message : "Something in this batch was refused by the database.";
      if (supportFor && added) await (await createClient()).rpc("admin_log", { bid: supportFor, p_action: "Imported data (stopped part way)", p_detail: `${added} ${r.title.toLowerCase()} added` });
      return { error: `${added ? `${added} rows were imported, then it stopped. ` : ""}${why} Nothing after row ${result.good[i].line} was added.` };
    }
    added += batch.length;
  }
  if (supportFor) await (await createClient()).rpc("admin_log", { bid: supportFor, p_action: "Imported data", p_detail: `${added} ${r.title.toLowerCase()} added` });
  revalidatePath(`/${section}`);
  revalidatePath("/dashboard");
  return { done: { added, skipped: result.bad.length + result.duplicates.length } };
}
