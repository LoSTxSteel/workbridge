import { Card } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { SetupForm } from "./SetupForm";
import { signOut } from "@/app/auth/actions";

// First login for business owners: the details every quote, invoice and CIS return needs.
// Shown by the app layout in place of everything else, so there's nothing to click away to until it's saved.
export async function SetupScreen({ business, email }: { business: { id: string; name: string }; email: string }) {
  const { data } = await (await createClient()).from("businesses").select("email, phone, address, company_number, vat_number").eq("id", business.id).maybeSingle();
  const v = Object.fromEntries(Object.entries(data ?? {}).map(([k, x]) => [k, String(x ?? "")]));
  if (!v.email) v.email = email;
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Welcome to Workbridge, {business.name}</h1>
        <p className="mt-1 text-slate-600">One quick step before you start. These details go on your quotes and invoices, so customers know who they&apos;re dealing with. You can change them later in Settings.</p>
      </div>
      <Card title="Your business details">
        <div className="px-5 pb-5"><SetupForm v={v} /></div>
      </Card>
      <form action={signOut} className="text-center">
        <button className="text-sm font-medium text-slate-500 hover:text-slate-700">Log out and finish later</button>
      </form>
    </div>
  );
}
