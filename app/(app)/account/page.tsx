import { Download } from "lucide-react";
import { Card } from "@/components/ui";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { TwoFactor } from "./TwoFactor";
import { DeleteBusinessForm, PasswordForm } from "./forms";
import { logOutEverywhere, logOutTeam } from "./actions";
import { SubmitButton } from "@/components/SubmitButton";
import { CertificateForm } from "@/components/CertificateForm";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ backup?: string; logout?: string }> }) {
  const { backup, logout } = await searchParams;
  const me = await getCurrentMember();
  const role = me?.member?.role;
  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const { data: mine } = me?.member?.business
    ? await supabase.from("employees").select("id").eq("business_id", me.member.business.id).eq("user_id", me.userId).maybeSingle()
    : { data: null };
  const { data: cards } = mine ? await supabase.from("employee_certificates").select("id, name, expires_on, path").eq("employee_id", mine.id).order("expires_on", { nullsFirst: false }) : { data: null };
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Your account</h1>
        <p className="text-sm text-slate-500">{me?.email} · {me?.member?.business?.name} · <span className="capitalize">{role}</span></p>
      </div>
      {backup === "used" && !factors?.totp?.length && (
        <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">You logged in with a backup code, so two-step verification is now off. Turn it on again below to get new backup codes.</p>
      )}
      {mine && (
        <Card title="My cards and tickets" subtitle="CSCS, CPCS, NPORS, first aid and other cards. Your managers can see these.">
          <ul className="divide-y divide-slate-100">
            {(cards ?? []).map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span><span className="font-medium text-slate-900">{c.name}</span>{c.expires_on && <span className="text-slate-500"> · expires {new Date(`${c.expires_on}T00:00:00`).toLocaleDateString("en-GB")}</span>}</span>
                {c.path && <a href={`/employee-certificates/${c.id}`} target="_blank" rel="noopener" className="text-xs font-medium text-brand-600 hover:text-brand-500">View</a>}
              </li>
            ))}
            {!cards?.length && <li className="py-2.5 text-sm text-slate-500">Nothing added yet.</li>}
          </ul>
          <CertificateForm />
        </Card>
      )}
      <Card title="Change password"><PasswordForm /></Card>
      <Card title="Two-step verification (2FA)" subtitle="A code from your phone as well as your password">
        <TwoFactor factorId={factors?.totp?.[0]?.id ?? null} />
      </Card>
      <Card title="Log out everywhere" subtitle="Think someone else has got into an account? Log them out now.">
        {logout === "failed" && <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Couldn&apos;t log the team out. Only the owner or an admin can do this.</p>}
        <div className="flex flex-wrap gap-3">
          <form action={logOutEverywhere}>
            <SubmitButton className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Log me out on all devices</SubmitButton>
          </form>
          {(role === "owner" || role === "admin") && (
            <details className="text-sm">
              <summary className="inline-flex cursor-pointer list-none items-center rounded-md border border-red-300 px-4 py-2 font-medium text-red-600 hover:bg-red-50">Log out the whole team</summary>
              <form action={logOutTeam} className="mt-2 flex flex-wrap items-center gap-3">
                <span className="text-slate-600">Everyone, including you, must log in again.</span>
                <SubmitButton className="rounded-md bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-500">Yes, log everyone out</SubmitButton>
              </form>
            </details>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-500">Then change your password above, and ask anyone affected to change theirs.</p>
      </Card>
      {(role === "owner" || role === "admin") && (
        <Card title="Download your data" subtitle="Everything stored for your business, in one Excel file (a sheet for each kind of record)">
          <a href="/account/export" className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <Download className="h-4 w-4" aria-hidden /> Download all data
          </a>
          <p className="mt-2 text-xs text-slate-500">For spreadsheets, use the Excel downloads on the Reports page.</p>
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
