import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { ReturnsForm } from "./ReturnsForm";
import { OffHireCard } from "@/components/OffHireCard";

export default async function HireReturnsPage() {
  const me = await getCurrentMember();
  if (!me?.member || me.member.role === "employee") notFound();
  const { data } = await (await createClient())
    .from("hires")
    .select("id, machine, supplier, start_date, expected_return, job:jobs(name)")
    .is("actual_return", null)
    .order("expected_return", { ascending: true, nullsFirst: false });
  const hires = ((data ?? []) as unknown as { id: string; machine: string; supplier: string | null; start_date: string; expected_return: string | null; job: { name: string } | null }[])
    .map((h) => ({ ...h, job: h.job?.name ?? null }));
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link href="/machinery" className="text-sm font-medium text-brand-600 hover:text-brand-500">← Plant hire</Link>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">Return plant</h1>
        <p className="text-sm text-slate-500">Off-hire several machines at once, or book them in to go back.</p>
      </div>
      <Card title="Machines on hire now">
        {hires.length ? <ReturnsForm hires={hires} today={today} /> : <p className="text-sm text-slate-600">Nothing is on hire right now.</p>}
      </Card>
      <OffHireCard />
    </div>
  );
}
