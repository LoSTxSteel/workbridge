import Link from "next/link";
import { notFound } from "next/navigation";
import { getResource } from "@/lib/resources";
import { getCurrentMember } from "@/lib/supabase/server";
import { AddForm } from "./AddForm";

export default async function NewRecordPage({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<Record<string, string>> }) {
  const { section } = await params;
  const r = getResource(section);
  const me = await getCurrentMember();
  if (!r || !me?.member || !r.editRoles.includes(me.member.role)) notFound();
  // Links like /jobs/new?customer_id=... pre-fill the form (only known fields; the save still checks everything).
  const prefill = Object.fromEntries(Object.entries(await searchParams).filter(([k, v]) => typeof v === "string" && v.length <= 200 && r.fields.some((f) => f.name === k)));

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link href={`/${section}`} className="text-sm font-medium text-brand-600 hover:text-brand-500">← {r.title}</Link>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">New {r.singular}</h1>
      </div>
      <div className="rounded-lg border border-slate-200 bg-card p-5 shadow-sm sm:p-6">
        <AddForm section={section} r={r} prefill={prefill} />
      </div>
    </div>
  );
}
