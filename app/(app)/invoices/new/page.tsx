import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";
import { createDocument } from "../actions";
import { DocumentForm } from "../DocumentForm";
import { isoDate, pickLists } from "../data";

export default async function NewDocumentPage({ searchParams }: { searchParams: Promise<{ kind?: string; customer_id?: string; job_id?: string }> }) {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (role !== "owner" && role !== "admin") notFound();
  const sp = await searchParams;
  const kind = sp.kind === "quote" ? "quote" : "invoice";
  const supabase = await createClient();
  const { data: biz } = await supabase.from("businesses").select("payment_terms_days").eq("id", me!.member!.business!.id).maybeSingle();
  const days = kind === "invoice" ? Number(biz?.payment_terms_days ?? 30) : 30;
  const today = new Date();
  const { customers, jobs } = await pickLists();

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <Link href={`/invoices?kind=${kind}`} className="text-sm font-medium text-brand-600 hover:text-brand-500">← Quotes &amp; invoices</Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">New {kind}</h1>
        <p className="text-sm text-slate-500">It&apos;s saved as a draft. The number is given automatically.</p>
      </div>
      {customers.length === 0 ? (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">Add a customer first. <Link href="/customers/new" className="font-medium underline">Add customer</Link></p>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-card p-5 shadow-sm sm:p-6">
          <DocumentForm
            action={createDocument.bind(null, kind)}
            kind={kind}
            customers={customers}
            jobs={jobs}
            initial={{
              customer_id: isUuid(sp.customer_id ?? "") ? sp.customer_id : undefined,
              job_id: isUuid(sp.job_id ?? "") ? sp.job_id : undefined,
              issue_date: isoDate(today),
              due_date: isoDate(new Date(today.getTime() + days * 86_400_000)),
              lines: [],
            }}
            submitLabel={`Save draft ${kind}`}
          />
        </div>
      )}
    </div>
  );
}
