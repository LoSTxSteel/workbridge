import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Logo } from "@/components/AppShell";
import { TwoFactor } from "@/app/(app)/account/TwoFactor";
import { createClient, getCurrentMember, needsMfa } from "@/lib/supabase/server";

export const metadata = { title: "Set up your support login · Worksbridge", robots: { index: false } };

/** New support staff land here: the support area only opens once 2-step verification is on. */
export default async function SupportSetupPage() {
  if (!(await getCurrentMember())) redirect("/support/login");
  if (await needsMfa()) redirect("/login/verify?next=/support");
  const supabase = await createClient();
  const [{ data: staff }, { data: factors }, { data: access }] = await Promise.all([
    supabase.rpc("am_support_staff"), supabase.auth.mfa.listFactors(), supabase.rpc("my_support_access"),
  ]);
  if (staff !== true) redirect("/support/login");
  if (access) redirect("/support"); // 2FA is on and this session has used it
  const factorId = factors?.totp?.find((f) => f.status === "verified")?.id ?? null;

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-card p-8 shadow-sm">
        <Logo />
        <h1 className="mt-6 flex items-center gap-2 text-xl font-semibold text-slate-900"><ShieldCheck className="h-5 w-5 text-brand-600" aria-hidden /> Welcome to Worksbridge support</h1>
        <p className="mb-6 mt-1 text-sm text-slate-600">Support can see every customer&apos;s account, so it needs 2-step verification. Turn it on below, then you&apos;re in.</p>
        <TwoFactor factorId={factorId} />
        {factorId && <Link href="/support" className="mt-6 inline-block rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">Go to support</Link>}
      </div>
    </div>
  );
}
