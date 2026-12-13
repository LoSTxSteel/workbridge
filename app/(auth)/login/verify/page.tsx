import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { redeemBackupCode, verifyLoginCode } from "@/app/auth/mfa";
import { signOut } from "@/app/auth/actions";
import { getCurrentMember, needsMfa } from "@/lib/supabase/server";

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "/dashboard" } = await searchParams;
  if (!(await getCurrentMember())) redirect("/login");
  if (!(await needsMfa())) redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Enter your code</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">Open your authenticator app (e.g. Google or Microsoft Authenticator) and type the 6-digit code for Worksbridge.</p>
      <AuthForm
        action={verifyLoginCode.bind(null, next)}
        submitLabel="Continue"
        fields={[
          { name: "code", label: "6-digit code", autoComplete: "one-time-code" },
          { name: "remember", label: "Remember this device for 14 days", type: "checkbox", hint: "Only tick this on your own phone or computer, not a shared one." },
        ]}
      />
      <details className="mt-6 rounded-lg border border-slate-200 p-3">
        <summary className="cursor-pointer text-sm font-medium text-brand-600">Lost your phone? Use a backup code</summary>
        <p className="mb-3 mt-2 text-xs text-slate-500">You got 5 backup codes when you turned on two-step verification. Using one turns two-step verification off so you can get in. Set it up again straight after.</p>
        <AuthForm action={redeemBackupCode} submitLabel="Use backup code" fields={[{ name: "backup", label: "Backup code", autoComplete: "off" }]} />
      </details>
      <form action={signOut} className="mt-4 text-center">
        <button className="text-sm font-medium text-slate-500 hover:text-slate-700">Log out</button>
      </form>
      <p className="mt-2 text-center text-xs text-slate-500">No backup codes either? Ask your business owner, or Worksbridge support, to reset it.</p>
    </>
  );
}
