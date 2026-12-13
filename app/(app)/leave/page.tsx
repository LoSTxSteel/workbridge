import { notFound } from "next/navigation";
import { Check, X } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { isoDay } from "@/lib/calendar";
import { LEAVE_KINDS, workingDays } from "@/lib/leave";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { cancelLeave, decideLeave } from "./actions";
import { LeaveForm } from "./LeaveForm";

type Leave = { id: string; start_date: string; end_date: string; kind: string; note: string | null; status: string; employee: { full_name: string } | null };

const nice = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const TONE = { pending: "amber", approved: "green", declined: "grey" } as const;

export default async function LeavePage() {
  const me = await getCurrentMember();
  if (!me?.member) notFound();
  const staff = me.member.role !== "employee";
  const today = isoDay(new Date());
  const supabase = await createClient();
  const [leaveQ, peopleQ] = await Promise.all([
    // RLS: staff see everyone's; employees see only their own.
    supabase.from("leave_requests").select("id, start_date, end_date, kind, note, status, employee:employees(full_name)").gte("end_date", staff ? today : "2000-01-01").order("start_date").limit(300),
    staff ? supabase.from("employees").select("id, full_name").eq("archived", false).neq("employment_status", "left").order("full_name") : Promise.resolve({ data: null }),
  ]);
  const leave = (leaveQ.data ?? []) as unknown as Leave[];
  const pending = leave.filter((l) => l.status === "pending");
  const rest = staff ? leave.filter((l) => l.status !== "pending") : leave;
  const btn = "inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold";

  const Row = ({ l, actions }: { l: Leave; actions: React.ReactNode }) => (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0 text-sm">
        <p className="font-medium text-slate-900">
          {staff && <>{l.employee?.full_name ?? "—"} · </>}{LEAVE_KINDS[l.kind] ?? l.kind} <Badge tone={TONE[l.status as keyof typeof TONE] ?? "grey"}>{l.status === "pending" ? (staff ? "Needs approval" : "Waiting for a manager") : l.status === "approved" ? "Approved" : "Declined"}</Badge>
        </p>
        <p className="text-slate-600">{nice(l.start_date)}{l.end_date !== l.start_date && <> to {nice(l.end_date)}</>} · {workingDays(l.start_date, l.end_date)} working day{workingDays(l.start_date, l.end_date) === 1 ? "" : "s"}</p>
        {l.note && <p className="text-xs text-slate-500">{l.note}</p>}
      </div>
      <div className="flex gap-2">{actions}</div>
    </li>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Leave</h1>
        <p className="text-sm text-slate-500">{staff ? "Approve requests and add leave for your team. Approved leave shows on the Calendar." : "Apply for time off here. It isn't booked until a manager approves it. You'll see the answer below and on your dashboard."}</p>
      </div>

      {staff && (
        <Card title="Waiting for approval" subtitle={pending.length ? `${pending.length} request${pending.length === 1 ? "" : "s"}` : "Nothing waiting"}>
          {pending.length === 0 ? <p className="text-sm text-slate-500">New requests from your team appear here.</p> : (
            <ul className="divide-y divide-slate-100">
              {pending.map((l) => (
                <Row key={l.id} l={l} actions={<>
                  <form action={decideLeave.bind(null, l.id, "approved")}><SubmitButton className={`${btn} bg-brand-600 text-white hover:bg-brand-500`}><Check className="h-4 w-4" aria-hidden />Approve</SubmitButton></form>
                  <form action={decideLeave.bind(null, l.id, "declined")}><SubmitButton className={`${btn} border border-slate-300 text-slate-700 hover:bg-slate-50`}><X className="h-4 w-4" aria-hidden />Decline</SubmitButton></form>
                </>} />
              ))}
            </ul>
          )}
        </Card>
      )}

      <Card title={staff ? "Add leave" : "Apply for leave"} subtitle={staff ? "For someone on your team. It's approved straight away." : "A manager has to approve this before it's booked."}>
        <LeaveForm people={staff ? ((peopleQ.data ?? []) as { id: string; full_name: string }[]) : null} today={today} />
      </Card>

      <Card title={staff ? "Upcoming leave" : "Your leave"}>
        {rest.length === 0 ? <p className="text-sm text-slate-500">Nothing yet.</p> : (
          <ul className="divide-y divide-slate-100">
            {rest.map((l) => (
              <Row key={l.id} l={l} actions={(staff || l.status === "pending") && (
                <form action={cancelLeave.bind(null, l.id)}><SubmitButton className={`${btn} text-slate-500 hover:text-red-600`}>{staff ? "Remove" : "Cancel"}</SubmitButton></form>
              )} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
