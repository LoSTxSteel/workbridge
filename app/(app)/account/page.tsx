import { Download } from "lucide-react";
import { Card } from "@/components/ui";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { TwoFactor } from "./TwoFactor";
import { DeleteBusinessForm, PasswordForm } from "./forms";

export default async function AccountPage() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  const { data: factors } = await (await createClient()).auth.mfa.listFactors();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Your account</h1>
        <p className="text-sm text-slate-500">{me?.email} · {me?.member?.business?.name} · <span className="capitalize">{role}</span></p>
      </div>
      <Card title="Change password"><PasswordForm /></Card>
      <Card title="Two-step verification (2FA)" subtitle="A code from your phone as well as your password">
        <TwoFactor factorId={factors?.totp?.[0]?.id ?? null} />
      </Card>
      {(role === "owner" || role === "admin") && (
        <Card title="Download your data" subtitle="Everything stored for your business, in one file (JSON)">
          <a href="/account/export" className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <Download className="h-4 w-4" aria-hidden /> Download all data
          </a>
          <p className="mt-2 text-xs text-slate-500">For spreadsheets, use the CSV downloads on the Reports page.</p>
        </Card>
      )}
      {role === "owner" && (
        <Card title="Delete business" subtitle="Danger zone">
          <DeleteBusinessForm name={me!.member!.business!.name} />
        </Card>
      )}
    </div>
  );
}
