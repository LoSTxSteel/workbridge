import Link from "next/link";
import { notFound } from "next/navigation";
import { Upload } from "lucide-react";
import { Card } from "@/components/ui";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { BusinessForm } from "./BusinessForm";

export default async function SettingsPage() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (role !== "owner" && role !== "admin") notFound();
  const supabase = await createClient();
  const { data } = await supabase.from("businesses").select("name, address, phone, email, vat_number, company_number, bank_details, payment_terms_days").eq("id", me!.member!.business!.id).maybeSingle();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h1>
      <Card title="Business details" subtitle="Shown on your quotes and invoices">
        <BusinessForm values={(data ?? {}) as Record<string, string | number | null>} />
      </Card>
      <Card title="Import data" subtitle="Moving from spreadsheets, Sage, Xero or QuickBooks? Bring your records in.">
        <div className="px-5 pb-5">
          <p className="text-sm text-slate-600">Customers, employees, jobs, vehicles, machinery, renewals and money in/out. Upload a CSV or paste from Excel. You&apos;ll see a preview before anything is saved.</p>
          <Link href="/import" className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">
            <Upload className="h-4 w-4" aria-hidden /> Import data
          </Link>
        </div>
      </Card>
    </div>
  );
}
