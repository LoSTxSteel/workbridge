import Link from "next/link";
import { billingState } from "@/lib/plans";
import { getCurrentMember } from "@/lib/supabase/server";

/** Professional and Business plan pages: Starter firms see what it unlocks instead of the page. */
export async function ProOnly({ feature, children }: { feature: string; children: React.ReactNode }) {
  const business = (await getCurrentMember())?.member?.business;
  if (business && billingState(business).hasDocuments) return <>{children}</>;
  return (
    <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-card p-8 text-center shadow-sm">
      <h1 className="text-lg font-semibold text-slate-900">{feature} are on the Professional plan</h1>
      <p className="mt-2 text-sm text-slate-500">Upgrade to send quotes and invoices as PDFs, see profit on every job and download reports to Excel.</p>
      <Link href="/billing" className="mt-6 inline-block rounded-full bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-500">See plans</Link>
    </div>
  );
}
