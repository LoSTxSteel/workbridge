import Link from "next/link";
import { Card } from "./ui";
import { formatDate, formatMoney } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { RetentionLaw } from "./RetentionLaw";

/** Retention customers still owe you, job by job, soonest first. Hidden when there's none (and for people who can't see invoices). */
export async function RetentionCard() {
  const { data } = await (await createClient()).from("job_retentions").select("job_id, name, outstanding, retention_first_due, retention_final_due").gt("outstanding", 0).limit(200);
  const jobs = (data ?? []) as { job_id: string; name: string; outstanding: string; retention_first_due: string | null; retention_final_due: string | null }[];
  if (!jobs.length) return null;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
  const next = (j: (typeof jobs)[number]) => [j.retention_first_due, j.retention_final_due].filter((d): d is string => !!d).sort().find((d) => d >= today) ?? j.retention_final_due ?? j.retention_first_due;
  jobs.sort((a, b) => (next(a) ?? "9").localeCompare(next(b) ?? "9"));
  const total = jobs.reduce((s, j) => s + Number(j.outstanding), 0);
  return (
    <Card title="Retention owed to you" subtitle={`${formatMoney(total)} across ${jobs.length} job${jobs.length === 1 ? "" : "s"}`}>
      <ul className="-my-2 divide-y divide-slate-100">
        {jobs.slice(0, 5).map((j) => {
          const due = next(j);
          return (
            <li key={j.job_id}>
              <Link href={`/jobs/${j.job_id}?tab=money`} className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-brand-600">
                <span className="min-w-0"><span className="block truncate font-medium text-slate-900">{j.name}</span>
                  <span className={`block text-xs ${due && due < today ? "text-red-600" : "text-slate-500"}`}>{due ? `${due < today ? "Was due" : "Due"} ${formatDate(new Date(`${due}T00:00:00`))}` : "No date set"}</span></span>
                <span className="font-semibold tabular-nums text-slate-900">{formatMoney(Number(j.outstanding))}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-3"><RetentionLaw /></div>
    </Card>
  );
}
