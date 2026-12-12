import { redirect } from "next/navigation";
import { Card } from "@/components/ui";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { SetupForm } from "./SetupForm";

// First login for business owners: the details every quote, invoice and CIS return needs.
export default async function SetupPage() {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business || me!.member!.role !== "owner") redirect("/");
  const { data } = await (await createClient()).from("businesses").select("email, phone, address, company_number, vat_number").eq("id", business.id).maybeSingle();
  const v = Object.fromEntries(Object.entries(data ?? {}).map(([k, x]) => [k, String(x ?? "")]));
  if (!v.email) v.email = me!.email;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Welcome to Workbridge, {business.name}</h1>
        <p className="mt-1 text-slate-600">One quick step before you start. These details go on your quotes and invoices, so customers know who they&apos;re dealing with. You can change them later in Settings.</p>
      </div>
      <Card title="Your business details">
        <div className="px-5 pb-5"><SetupForm v={v} /></div>
      </Card>
    </div>
  );
}
