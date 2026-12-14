import type { Option } from "@/components/records/RecordForm";
import { RESOURCES, type Resource } from "@/lib/resources";
import { createClient } from "@/lib/supabase/server";

/** Choices for every "link to another record" field, e.g. the customer list on a job form. */
export async function loadRefOptions(r: Resource): Promise<Record<string, Option[]>> {
  const supabase = await createClient();
  const refs = r.fields.filter((f) => f.type === "ref" && f.ref);
  const lists = await Promise.all(
    refs.map((f) => {
      const target = RESOURCES[f.ref!];
      // Jobs carry their customer, so a form can show only the chosen customer's jobs.
      let q = supabase.from(target.table).select(`id, ${target.titleField}${f.ref === "jobs" ? ", customer_id" : ""}`).order(target.titleField).limit(1000);
      if ("archivable" in target && target.archivable) q = q.eq("archived", false);
      return q;
    }),
  );
  return Object.fromEntries(
    refs.map((f, i) => {
      const target = RESOURCES[f.ref!];
      return [f.name, ((lists[i].data ?? []) as unknown as Record<string, string>[]).map((row) => ({ value: row.id, label: row[target.titleField], ...(f.ref === "jobs" ? { customer: row.customer_id ?? null } : {}) }))];
    }),
  );
}
