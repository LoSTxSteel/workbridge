import { REMINDER_DAYS } from "@/lib/customerEmail";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Upload } from "lucide-react";
import { Card } from "@/components/ui";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { BusinessForm, LogoForm } from "./BusinessForm";
import { adminClient } from "@/lib/supabase/admin";
import { setAutoReminders, setSupportAccess } from "./actions";
import { SubmitButton } from "@/components/SubmitButton";

export default async function SettingsPage() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (role !== "owner" && role !== "admin") notFound();
  const supabase = await createClient();
  const bid = me!.member!.business!.id;
  const [{ data }, { data: log }] = await Promise.all([
    supabase.from("businesses").select("name, address, phone, email, vat_number, company_number, bank_details, payment_terms_days, support_access_until, logo_path, auto_reminders").eq("id", bid).maybeSingle(),
    supabase.from("support_actions").select("at, action, detail, by_support").eq("business_id", bid).order("at", { ascending: false }).limit(10),
  ]);
  const logoUrl = data?.logo_path ? (await adminClient()?.storage.from("job-documents").createSignedUrl(data.logo_path, 600))?.data?.signedUrl ?? null : null;
  const until = data?.support_access_until ? new Date(data.support_access_until) : null;
  const open = !!until && until > new Date();
  const when = (d: string | Date) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900">Settings</h1>
      <Card title="Business details" subtitle="Shown on your quotes and invoices">
        <BusinessForm values={(data ?? {}) as Record<string, string | number | null>} />
      </Card>
      <div id="reminders" />
      <Card title="Overdue reminders" subtitle="Automatic, polite emails to customers when an invoice isn't paid on time">
        <p className="text-sm text-slate-700">
          {data?.auto_reminders
            ? <>On. Customers are emailed {REMINDER_DAYS.join(", ")} days after an invoice is due, with the invoice attached, until it&apos;s paid. You can leave out any invoice from its page.</>
            : "Off. Turn on to email customers automatically when an invoice is overdue (it uses the customer's email address)."}
        </p>
        <form action={setAutoReminders.bind(null, !data?.auto_reminders)} className="mt-3">
          <SubmitButton className={data?.auto_reminders ? "rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50" : "rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500"}>
            {data?.auto_reminders ? "Turn reminders off" : "Turn reminders on"}
          </SubmitButton>
        </form>
      </Card>
      <Card title="Logo" subtitle="Printed at the top of your quotes and invoices">
        <LogoForm logoUrl={logoUrl} />
      </Card>
      <Card title="Import data" subtitle="Moving from spreadsheets, Sage, Xero or QuickBooks? Bring your records in.">
        <div>
          <p className="text-sm text-slate-600">Customers, employees, jobs, vehicles, plant, renewals and money in/out. Upload an Excel or CSV file, or paste from Excel. You&apos;ll see a preview before anything is saved.</p>
          <Link href="/import" className="mt-3 inline-flex items-center gap-2 rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">
            <Upload className="h-4 w-4" aria-hidden /> Import data
          </Link>
        </div>
      </Card>
      <Card title="Support access" subtitle="Let the Worksbridge team into your account to help, for example to import your spreadsheets for you.">
        <div className="space-y-3 text-sm">
          <p className={open ? "font-medium text-emerald-700" : "text-slate-600"}>
            {open ? `Support can get in until ${when(until!)}. It switches off by itself then.` : "Off. Support can't see or change your jobs, staff or money."}
          </p>
          <form action={setSupportAccess}>
            <input type="hidden" name="days" value={open ? 0 : 7} />
            <SubmitButton className={open ? "rounded-md border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50" : "rounded-md bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-500"}>
              {open ? "Switch support access off now" : "Let support in for 7 days"}
            </SubmitButton>
          </form>
          {log && log.length > 0 && (
            <details>
              <summary className="cursor-pointer text-slate-600 hover:text-slate-900">What support has done ({log.length})</summary>
              <ul className="mt-2 space-y-1">
                {log.map((l, i) => <li key={i} className="text-slate-600"><span className="text-slate-400">{when(l.at)}</span> · {l.action}{l.detail ? `: ${l.detail}` : ""}{l.by_support ? "" : " (by your team)"}</li>)}
              </ul>
            </details>
          )}
        </div>
      </Card>
    </div>
  );
}
