import Link from "next/link";
import { HardHat } from "lucide-react";
import { AuthForm } from "@/components/AuthForm";
import { logIn } from "@/app/auth/actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; deleted?: string; expired?: string; loggedout?: string }> }) {
  const { error, deleted, expired, loggedout } = await searchParams;
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Log in</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">For business owners and their teams.</p>
      {expired && <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">For your security, please log in again. Tick &ldquo;Remember this device&rdquo; on the code screen to stay logged in for 14 days.</p>}
      {loggedout && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Logged out on every device. Log in again, then change your password.</p>}
      {deleted && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Your business and all its data have been deleted.</p>}
      {error === "demo" && (
        <p role="alert" className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">The demo isn&apos;t available right now. Please try again in a minute, or start a free trial.</p>
      )}
      {error === "link" && (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-600/20">
          That link has expired or was opened on a different device. If you were confirming your email, it&apos;s confirmed — just log in.
        </p>
      )}
      <AuthForm
        action={logIn}
        submitLabel="Log in"
        fields={[
          { name: "email", label: "Email", type: "email", autoComplete: "email" },
          { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
        ]}
      />
      <div className="mt-6 flex justify-between text-sm">
        <Link href="/forgot-password" className="font-medium text-brand-600 hover:text-brand-500">Forgot password?</Link>
        <Link href="/signup" className="font-medium text-brand-600 hover:text-brand-500">Create an account</Link>
      </div>
      <div className="mt-6 flex gap-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
        <HardHat className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" aria-hidden />
        <p>
          <strong className="text-slate-900">Working for a business on Worksbridge?</strong> Log in here with the email your employer used. First time? Open the invite email they sent and click the link to choose your password.
        </p>
      </div>
    </>
  );
}
