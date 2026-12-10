import { notFound } from "next/navigation";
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
    </div>
  );
}
