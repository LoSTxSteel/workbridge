import type { Option } from "@/components/records/RecordForm";
import { RESOURCES, type Resource } from "@/lib/resources";
import { createClient } from "@/lib/supabase/server";

/** Choices for every "link to another record" field, e.g. the customer list on a job form. */
export async function loadRefOptions(r: Resource): Promise<Record<string, Option[]>> {
  const supabase = await createClient();
  const out: Record<string, Option[]> = {};
  for (const f of r.fields) {
    if (f.type !== "ref" || !f.ref) continue;
    const target = RESOURCES[f.ref];
    let q = supabase.from(target.table).select(`id, ${target.titleField}`).order(target.titleField).limit(1000);
    if ("archivable" in target && target.archivable) q = q.eq("archived", false);
    const { data } = await q;
    out[f.name] = ((data ?? []) as unknown as Record<string, string>[]).map((row) => ({ value: row.id, label: row[target.titleField] }));
  }
  return out;
}
