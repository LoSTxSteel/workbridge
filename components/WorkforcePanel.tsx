import Link from "next/link";
import type { Employee } from "@/lib/dashboard";
import { Badge, Card, Stat } from "./ui";

export function WorkforcePanel({ employees }: { employees: Employee[] }) {
  const onJobs = employees.filter((e) => e.job).length;
  return (
    <Card title="Your team" subtitle={`${onJobs} on a live job`} href="/employees">
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Team" value={employees.length} />
        <Stat label="On a live job" value={onJobs} />
      </div>
      <ul className="mt-4 divide-y divide-slate-100">
        {employees.map((e) => (
          <li key={e.id}>
            <Link href={`/employees/${e.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-slate-50">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
                {e.name.split(" ").map((p) => p[0]).join("")}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">{e.name}</p>
                <p className="truncate text-xs text-slate-500">{e.role}</p>
              </div>
              {e.job ? <Badge tone="green">{e.job}</Badge> : <Badge tone="grey">Not on a job</Badge>}
            </Link>
          </li>
        ))}
        {employees.length === 0 && (
          <li className="py-2 text-sm text-slate-500">
            No employees yet. <Link href="/employees/new" className="font-medium text-brand-600 hover:text-brand-500">Add your team</Link>
          </li>
        )}
      </ul>
    </Card>
  );
}
