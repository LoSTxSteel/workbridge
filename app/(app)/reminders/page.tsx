import { MyReminders } from "@/components/MyReminders";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, CheckCheck, EyeOff } from "lucide-react";
import { Badge, Card, URGENCY_TONE } from "@/components/ui";
import { toDate } from "@/components/records/display";
import { dueLabel, formatDate, urgency } from "@/lib/dates";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { markAllRead, markNotification } from "./actions";
import { SettingsForm } from "./SettingsForm";
import { SubmitButton } from "@/components/SubmitButton";

type Note = { id: number; title: string; detail: string | null; href: string; category: string; due_date: string; created_at: string; read_at: string | null; completed_at: string | null; dismissed_at: string | null };
type Due = { source_key: string; title: string; detail: string; href: string; category: string; due_date: string };

const iconButton = "rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900";

export default async function RemindersPage() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (!role) redirect("/login");
  if (role === "employee") return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Reminders</h1>
        <p className="text-sm text-slate-500">Your tickets and training with expiry dates, and your leave requests. Tell your manager before anything runs out.</p>
      </div>
      <Card title="Your reminders"><MyReminders /></Card>
    </div>
  );
  const today = new Date();
  const horizon = new Date(today.getTime() + 60 * 86_400_000).toISOString().slice(0, 10);
  const supabase = await createClient();
  const [notes, due, settings] = await Promise.all([
    supabase.from("notifications").select("*").is("completed_at", null).is("dismissed_at", null).order("read_at", { nullsFirst: true }).order("due_date").limit(200),
    supabase.from("due_items").select("source_key, title, detail, href, category, due_date").lte("due_date", horizon).order("due_date").limit(300),
    supabase.from("reminder_settings").select("days_before, notify_overdue").maybeSingle(),
  ]);
  const list = (notes.data ?? []) as unknown as Note[];
  const upcoming = (due.data ?? []) as unknown as Due[];
  const unread = list.filter((n) => !n.read_at).length;
  const s = (settings.data ?? { days_before: [30, 14, 7, 3, 1, 0], notify_overdue: true }) as { days_before: number[]; notify_overdue: boolean };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Reminders</h1>
          <p className="text-sm text-slate-500">{unread} unread · checked automatically every morning</p>
        </div>
        {unread > 0 && (
          <form action={markAllRead}>
            <SubmitButton className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <CheckCheck className="h-4 w-4" aria-hidden /> Mark all as read
            </SubmitButton>
          </form>
        )}
      </div>

      <Card title="Notifications" subtitle="Complete = it's sorted, stop reminding. Dismiss = hide this one.">
        <ul className="divide-y divide-slate-100">
          {list.map((n) => {
            const due = toDate(n.due_date);
            return (
              <li key={n.id} className={`flex items-center gap-3 py-3 ${n.read_at ? "opacity-70" : ""}`}>
                {!n.read_at && <span className="h-2 w-2 shrink-0 rounded-full bg-brand-500" aria-label="Unread" />}
                <Link href={n.href} className="min-w-0 flex-1">
                  <p className={`truncate text-sm text-slate-900 ${n.read_at ? "" : "font-semibold"}`}>{n.title}</p>
                  <p className="truncate text-xs text-slate-500">{n.category}{n.detail && ` · ${n.detail}`} · {formatDate(due)}</p>
                </Link>
                <Badge tone={URGENCY_TONE[urgency(due, today)]}>{dueLabel(due, today)}</Badge>
                <div className="flex shrink-0">
                  {!n.read_at && (
                    <form action={markNotification.bind(null, n.id, "read")}><SubmitButton aria-label="Mark as read" title="Mark as read" className={iconButton}><Check className="h-4 w-4" /></SubmitButton></form>
                  )}
                  <form action={markNotification.bind(null, n.id, "complete")}><SubmitButton aria-label="Mark complete" title="Complete" className={`${iconButton} hover:text-emerald-600`}><CheckCheck className="h-4 w-4" /></SubmitButton></form>
                  <form action={markNotification.bind(null, n.id, "dismiss")}><SubmitButton aria-label="Dismiss" title="Dismiss" className={iconButton}><EyeOff className="h-4 w-4" /></SubmitButton></form>
                </div>
              </li>
            );
          })}
          {list.length === 0 && <li className="py-6 text-center text-sm text-slate-500">You&apos;re all caught up.</li>}
        </ul>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Coming up in the next 60 days" className="lg:col-span-2">
          <ul className="divide-y divide-slate-100">
            {upcoming.map((d) => {
              const due = toDate(d.due_date);
              return (
                <li key={d.source_key}>
                  <Link href={d.href} className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-slate-50">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-slate-900">{d.title}</span>
                      <span className="block truncate text-xs text-slate-500">{d.category}{d.detail && ` · ${d.detail}`}</span>
                    </span>
                    <Badge tone={URGENCY_TONE[urgency(due, today)]}>{dueLabel(due, today)}</Badge>
                  </Link>
                </li>
              );
            })}
            {upcoming.length === 0 && <li className="py-2 text-sm text-slate-500">Nothing due. Add vehicles, renewals, qualifications and hire return dates to be reminded.</li>}
          </ul>
        </Card>
        <Card title="Reminder settings">
          {role === "owner" || role === "admin" ? (
            <SettingsForm days={s.days_before} overdue={s.notify_overdue} />
          ) : (
            <p className="text-sm text-slate-600">Reminders are sent {s.days_before.join(", ")} days before each date. Owners and admins can change this.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
