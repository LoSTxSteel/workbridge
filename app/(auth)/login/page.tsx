import Link from "next/link";
import { HardHat } from "lucide-react";
import { AuthForm } from "@/components/AuthForm";
import { logIn } from "@/app/auth/actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; deleted?: string }> }) {
  const { error, deleted } = await searchParams;
  return (
    <>
      <Link href="/employee-login" className="mb-6 flex items-center justify-center gap-2 rounded-full border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
        <HardHat className="h-4 w-4" aria-hidden /> I&apos;m an employee: go to employee login
      </Link>
      <h1 className="text-xl font-semibold text-slate-900">Business login</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">Welcome back.</p>
      {deleted && <p className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Your business and all its data have been deleted.</p>}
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
    </>
  );
}
