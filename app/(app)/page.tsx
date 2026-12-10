import { ActiveJobs } from "@/components/ActiveJobs";
import { AttentionPanel } from "@/components/AttentionPanel";
import { FinanceOverview } from "@/components/FinanceOverview";
import { MachineryPanel } from "@/components/MachineryPanel";
import { WorkforcePanel } from "@/components/WorkforcePanel";
import { getDemoData } from "@/lib/demo-data";
import { getCurrentMember } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const me = await getCurrentMember();
  const today = new Date();
  const { jobs, hires, employees, reminders } = getDemoData(today);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            {today.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {me?.member?.business?.name}
          </p>
        </div>
        <span className="w-fit rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-600/20">
          Demonstration data
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* On phones the reminders come first; on desktop they sit beside the finances. */}
        <div className="lg:order-2">
          <AttentionPanel reminders={reminders} today={today} />
        </div>
        <div className="lg:order-1 lg:col-span-2">
          <FinanceOverview />
        </div>
      </div>

      <ActiveJobs jobs={jobs} />

      <div className="grid gap-6 xl:grid-cols-2">
        <MachineryPanel hires={hires} today={today} />
        <WorkforcePanel employees={employees} />
      </div>
    </div>
  );
}
