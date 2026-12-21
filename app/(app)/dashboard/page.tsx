import { EmployeeHome } from "@/components/EmployeeHome";
import Link from "next/link";
import { Shortcuts } from "@/components/Shortcuts";
import { RestartTour } from "@/components/WelcomeTour";
import { ActiveJobs } from "@/components/ActiveJobs";
import { AttentionPanel } from "@/components/AttentionPanel";
import dynamic from "next/dynamic";

// The chart library is big; load it after the rest of the dashboard so older phones get a usable page sooner.
const FinanceOverview = dynamic(() => import("@/components/FinanceOverview").then((m) => m.FinanceOverview), {
  loading: () => <div className="h-96 animate-pulse rounded-lg border border-slate-200 bg-card" aria-label="Loading finances" />,
});
import { MachineryPanel } from "@/components/MachineryPanel";
import { OffHireCard } from "@/components/OffHireCard";
import { RetentionCard } from "@/components/RetentionCard";
import { WorkforcePanel } from "@/components/WorkforcePanel";
import { getDashboard } from "@/lib/dashboard";
import { getCurrentMember } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (role === "employee") return <EmployeeHome name={me?.member?.full_name ?? me?.email ?? ""} />; // no business figures
  const seesFinances = role === "owner" || role === "admin";
  const today = new Date();
  const { jobs, hires, employees, reminders, money } = await getDashboard();
  const brandNew = !jobs.length && !employees.length && !money.length && !hires.length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500">
          {today.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" })} · {me?.member?.business?.name}
          {!me?.member?.business?.is_demo && <> · <RestartTour /></>}
        </p>
      </div>

      {role && me?.member?.business && <Shortcuts role={role} scope={`${me.userId}:${me.member.business.id}`} />}

      {brandNew && (
        <section className="rounded-lg border border-slate-200 border-l-4 border-l-hivis bg-card p-5">
          <h2 className="font-semibold text-slate-900">Welcome to Worksbridge</h2>
          <p className="mt-1 text-sm text-slate-600">Add a few records and this dashboard fills itself in. A good order to start:</p>
          <ol className="mt-3 flex flex-wrap gap-2 text-sm">
            {[["/customers/new", "1. Add a customer"], ["/jobs/new", "2. Add a job"], ["/employees/new", "3. Add your team"], ["/machinery/new", "4. Record plant hire"], ...(seesFinances ? [["/finances/new", "5. Record income or a cost"]] : [])].map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="inline-block rounded-lg bg-card px-3 py-2 font-medium text-brand-600 ring-1 ring-slate-200 hover:bg-slate-50">{label}</Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* On phones the reminders come first; on desktop they sit beside the finances. */}
        <div className={seesFinances ? "lg:order-2" : "lg:col-span-3"}>
          <AttentionPanel reminders={reminders} today={today} />
        </div>
        {seesFinances && (
          <div className="lg:order-1 lg:col-span-2">
            <FinanceOverview rows={money} />
          </div>
        )}
      </div>

      <ActiveJobs jobs={jobs} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <MachineryPanel hires={hires} today={today} />
        <WorkforcePanel employees={employees} />
      </div>

      <OffHireCard />
      <RetentionCard />
    </div>
  );
}
