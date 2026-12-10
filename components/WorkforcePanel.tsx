import Link from "next/link";
import type { Employee } from "@/lib/dashboard";
import { Badge, Card, Stat } from "./ui";

export function WorkforcePanel({ employees }: { employees: Employee[] }) {
  const working = employees.filter((e) => e.workingToday);
  const clockedIn = employees.filter((e) => e.clockedIn).length;
  const missing = employees.filter((e) => e.timesheetMissing).length;

  return (
    <Card title="Workforce today" subtitle={`${clockedIn} clocked in right now`} href="/employees">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Worked today" value={working.length} />
        <Stat label="Team" value={employees.length} />
        <Stat label="Clocked in" value={clockedIn} />
        <Stat label="No timesheet (7 days)" value={missing} tone={missing ? "red" : undefined} />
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
                <p className="truncate text-xs text-slate-500">{e.job ?? e.role}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                {e.clockedIn ? (
                  <Badge tone="green">Clocked in</Badge>
                ) : e.workingToday ? (
                  <Badge tone="grey">Finished today</Badge>
                ) : (
                  <Badge tone="grey">Not in today</Badge>
                )}
                {e.timesheetMissing && <Badge tone="red">No timesheet</Badge>}
              </div>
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
