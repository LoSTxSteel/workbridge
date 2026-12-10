import Link from "next/link";
import { MapPin } from "lucide-react";
import { formatDate, formatMoney } from "@/lib/dates";
import type { Job, JobStatus } from "@/lib/dashboard";
import { Badge, Card, type Tone } from "./ui";

const STATUS_TONE: Record<JobStatus, Tone> = { "On track": "green", "At risk": "amber", Delayed: "red", "Starting soon": "blue" };

function Team({ names }: { names: string[] }) {
  return (
    <div className="flex -space-x-2" title={names.join(", ")}>
      {names.slice(0, 3).map((n) => (
        <span key={n} className="flex h-7 w-7 items-center justify-center rounded-full bg-navy-700 text-[10px] font-semibold text-white ring-2 ring-white">
          {n.split(" ").map((p) => p[0]).join("")}
        </span>
      ))}
      {names.length > 3 && (
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-600 ring-2 ring-white">
          +{names.length - 3}
        </span>
      )}
    </div>
  );
}

export function ActiveJobs({ jobs }: { jobs: Job[] }) {
  return (
    <Card title="Active jobs" subtitle={`${jobs.length} jobs · ${formatMoney(jobs.reduce((s, j) => s + j.value, 0))} total value`} href="/jobs">
      {jobs.length === 0 && (
        <p className="text-sm text-slate-500">
          No active jobs. <Link href="/jobs/new" className="font-medium text-brand-600 hover:text-brand-500">Add a job</Link>
        </p>
      )}
      {/* Phones and tablets: cards */}
      <ul className="space-y-3 md:hidden">
        {jobs.map((j) => (
          <li key={j.id}>
            <Link href={`/jobs/${j.id}`} className="block rounded-xl border border-slate-200 p-4 hover:bg-slate-50">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">{j.name}</p>
                  <p className="text-sm text-slate-500">{j.customer}</p>
                </div>
                <Badge tone={STATUS_TONE[j.status]}>{j.status}</Badge>
              </div>
              <p className="mt-2 flex items-center gap-1 text-xs text-slate-500">
                <MapPin className="h-3 w-3" aria-hidden /> {j.location}
              </p>
              <div className="mt-3 flex items-center justify-between">
                <Team names={j.team} />
                <div className="text-right">
                  <p className="font-semibold text-slate-900">{formatMoney(j.value)}</p>
                  <p className="text-xs text-slate-500">{j.due ? `Due ${formatDate(j.due)}` : "No end date"}</p>
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      {/* Larger screens: table */}
      <div className={`-mx-5 hidden overflow-x-auto ${jobs.length ? "md:block" : ""}`}>
        <table className="w-full text-left text-sm">
          <thead className="border-y border-slate-100 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-2.5 font-medium">Job</th>
              <th className="px-3 py-2.5 font-medium">Location</th>
              <th className="px-3 py-2.5 font-medium">Start</th>
              <th className="px-3 py-2.5 font-medium">Expected completion</th>
              <th className="px-3 py-2.5 font-medium">Status</th>
              <th className="px-3 py-2.5 font-medium">Team</th>
              <th className="px-5 py-2.5 text-right font-medium">Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {jobs.map((j) => (
              <tr key={j.id} className="hover:bg-slate-50">
                <td className="px-5 py-3">
                  <Link href={`/jobs/${j.id}`} className="font-medium text-slate-900 hover:text-brand-600">
                    {j.name}
                  </Link>
                  <p className="text-xs text-slate-500">{j.customer}</p>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-slate-600">{j.location}</td>
                <td className="whitespace-nowrap px-3 py-3 text-slate-600">{j.start ? formatDate(j.start) : "—"}</td>
                <td className="whitespace-nowrap px-3 py-3 text-slate-600">{j.due ? formatDate(j.due) : "—"}</td>
                <td className="px-3 py-3">
                  <Badge tone={STATUS_TONE[j.status]}>{j.status}</Badge>
                </td>
                <td className="px-3 py-3">
                  <Team names={j.team} />
                </td>
                <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-slate-900">{formatMoney(j.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
