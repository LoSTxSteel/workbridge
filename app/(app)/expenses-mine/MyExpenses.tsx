import { Badge, Card } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { isoDay } from "@/lib/calendar";
import { formatDate, formatMoney } from "@/lib/dates";
import { RESOURCES, type Resource } from "@/lib/resources";
import { createClient } from "@/lib/supabase/server";
import { deleteMyExpense } from "./actions";
import { MyExpenseForm } from "./MyExpenseForm";

const STATUS = { submitted: ["Recorded", "grey"], approved: ["Recorded", "grey"], paid_back: ["Paid back", "green"], rejected: ["Rejected", "red"] } as const;
const opts = (name: string) => (RESOURCES.expenses as Resource).fields.find((f) => f.name === name)?.options ?? [];

/** The Expenses page for a normal team member: their own expenses only. */
export async function MyExpenses() {
  const supabase = await createClient();
  const [expQ, jobsQ] = await Promise.all([
    supabase.from("expenses").select("id, date, description, category, amount, status, paid_with").order("date", { ascending: false }).limit(100),
    supabase.from("my_assigned_jobs").select("id, name").in("status", ["planned", "in_progress", "on_hold"]).order("name"),
  ]);
  const rows = (expQ.data ?? []) as { id: string; date: string; description: string; category: string; amount: string; status: keyof typeof STATUS; paid_with: string }[];
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Expenses</h1>
        <p className="text-sm text-slate-500">Things you paid for on the job. If you used your own money, your manager sees you need paying back.</p>
      </div>
      <Card title="Add an expense">
        <MyExpenseForm categories={opts("category")} paidWith={opts("paid_with")} jobs={(jobsQ.data ?? []) as { id: string; name: string }[]} today={isoDay(new Date())} />
      </Card>
      <Card title="Your expenses">
        {rows.length === 0 ? <p className="text-sm text-slate-500">Nothing yet.</p> : (
          <ul className="divide-y divide-slate-100">
            {rows.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="block font-medium text-slate-900">{e.description}</span>
                  <span className="text-xs text-slate-500">{formatDate(new Date(`${e.date}T00:00:00`))} · {e.category} · {formatMoney(Number(e.amount))}</span>
                </span>
                <span className="flex items-center gap-2">
                  {e.paid_with === "own" && e.status === "approved" ? <Badge tone="amber">To be paid back to you</Badge> : <Badge tone={STATUS[e.status]?.[1] ?? "grey"}>{STATUS[e.status]?.[0] ?? e.status}</Badge>}
                  {e.status === "approved" && <form action={deleteMyExpense.bind(null, e.id)}><SubmitButton className="text-xs font-medium text-slate-500 hover:text-red-600">Delete</SubmitButton></form>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
