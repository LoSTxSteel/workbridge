import Link from "next/link";
import type { Employee } from "@/lib/demo-data";
import { Badge, Card, Stat } from "./ui";

export function WorkforcePanel({ employees }: { employees: Employee[] }) {
  const working = employees.filter((e) => e.workingToday);
  const assigned = working.filter((e) => e.job).length;
  const clockedIn = employees.filter((e) => e.clockedIn).length;
  const missing = employees.filter((e) => e.timesheetMissing).length;

  return (
    <Card title="Workforce today" subtitle={`${clockedIn} of ${working.length} rostered staff clocked in`} href="/employees">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Working today" value={working.length} />
        <Stat label="On jobs" value={assigned} />
        <Stat label="Clocked in" value={clockedIn} />
        <Stat label="Missing timesheets" value={missing} tone={missing ? "red" : undefined} />
      </div>
      <ul className="mt-4 divide-y divide-slate-100">
        {employees.map((e) => (
          <li key={e.id}>
            <Link href={`/employees#${e.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-slate-50">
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
                  <Badge tone="amber">Not clocked in</Badge>
                ) : (
                  <Badge tone="grey">Off today</Badge>
                )}
                {e.timesheetMissing && <Badge tone="red">Timesheet missing</Badge>}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
