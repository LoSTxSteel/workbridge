import Link from "next/link";
import { Badge, URGENCY_TONE } from "@/components/ui";
import { dueLabel, formatDate, urgency } from "@/lib/dates";
import { LEAVE_KINDS } from "@/lib/leave";
import { createClient } from "@/lib/supabase/server";

const day = (v: string) => new Date(`${v}T00:00:00`);

/** An employee's own reminders: their tickets and training expiring, and answers to their leave requests.
 *  The database only returns their own rows. */
export async function MyReminders({ limitDays }: { limitDays?: number }) {
  const supabase = await createClient();
  const today = new Date(new Date().toDateString());
  const [certsQ, leaveQ] = await Promise.all([
    supabase.from("employee_certificates").select("id, name, kind, expires_on").not("expires_on", "is", null).order("expires_on"),
    supabase.from("leave_requests").select("id, start_date, end_date, kind, status").gte("end_date", today.toISOString().slice(0, 10)).order("start_date"),
  ]);
  const horizon = limitDays ? new Date(today.getTime() + limitDays * 86_400_000) : null;
  const certs = ((certsQ.data ?? []) as { id: string; name: string; kind: string; expires_on: string }[]).filter((c) => !horizon || day(c.expires_on) <= horizon);
  const leave = (leaveQ.data ?? []) as { id: string; start_date: string; end_date: string; kind: string; status: string }[];

  if (!certs.length && !leave.length) return <p className="text-sm text-slate-500">Nothing needs your attention. Tickets close to expiring and answers to your leave requests show here.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {certs.map((c) => {
        const u = urgency(day(c.expires_on), today);
        return (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
            <span><span className="font-medium text-slate-900">{c.name}</span> <span className="text-slate-500">{c.kind === "training" ? "training" : "ticket"} {u === "overdue" ? "expired" : "expires"} {formatDate(day(c.expires_on))}</span></span>
            <Badge tone={u === "upcoming" ? "green" : URGENCY_TONE[u]}>{u === "overdue" ? "Expired: tell your manager" : dueLabel(day(c.expires_on), today).replace("Due", "Expires")}</Badge>
          </li>
        );
      })}
      {leave.map((l) => (
        <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
          <Link href="/leave" className="text-slate-900 hover:text-brand-600">
            <span className="font-medium">{LEAVE_KINDS[l.kind] ?? "Leave"}</span> <span className="text-slate-500">{formatDate(day(l.start_date))}{l.end_date !== l.start_date ? ` to ${formatDate(day(l.end_date))}` : ""}</span>
          </Link>
          <Badge tone={l.status === "approved" ? "green" : l.status === "declined" ? "red" : "amber"}>{l.status === "pending" ? "Waiting for your manager" : l.status === "approved" ? "Approved" : "Declined"}</Badge>
        </li>
      ))}
    </ul>
  );
}
