import { Card } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { formatDate, formatMoney } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { markPaidBack } from "./actions";

type Owed = { id: string; date: string; description: string; amount: string; employee_id: string; employee: { full_name: string } | null };

/** Top of the managers' Expenses page: who paid with their own money and still needs paying back. */
export async function PayBackPanel() {
  const { data } = await (await createClient()).from("expenses")
    .select("id, date, description, amount, employee_id, employee:employees(full_name)")
    .eq("status", "approved").eq("paid_with", "own").eq("archived", false).order("date");
  const rows = (data ?? []) as unknown as Owed[];
  if (!rows.length) return null;
  const people = [...new Map(rows.map((r) => [r.employee_id, r.employee?.full_name ?? "Someone"])).entries()];
  return (
    <Card title="To pay back" subtitle="Team members who paid with their own money" className="border-amber-300">
      <ul className="divide-y divide-slate-100">
        {people.map(([id, name]) => {
          const theirs = rows.filter((r) => r.employee_id === id);
          const total = theirs.reduce((s, r) => s + Number(r.amount), 0);
          return (
            <li key={id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 text-sm">
                <p className="text-base font-bold text-slate-900">{name}: {formatMoney(total)}</p>
                <ul className="mt-1 space-y-0.5 text-slate-600">
                  {theirs.map((r) => <li key={r.id}>{formatDate(new Date(`${r.date}T00:00:00`))} · {r.description} · {formatMoney(Number(r.amount))}</li>)}
                </ul>
              </div>
              <form action={markPaidBack.bind(null, id)}>
                <SubmitButton className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Mark paid back</SubmitButton>
              </form>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
