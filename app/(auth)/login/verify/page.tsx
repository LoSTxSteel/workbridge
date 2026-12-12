import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { verifyLoginCode } from "@/app/auth/mfa";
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
        fields={[{ name: "code", label: "6-digit code", autoComplete: "one-time-code" }]}
      />
      <form action={signOut} className="mt-6 text-center">
        <button className="text-sm font-medium text-brand-600 hover:text-brand-500">Lost your phone? Log out</button>
      </form>
      <p className="mt-2 text-center text-xs text-slate-500">If you can&apos;t get a code, ask your business owner, or Worksbridge support, to reset it.</p>
    </>
  );
}
