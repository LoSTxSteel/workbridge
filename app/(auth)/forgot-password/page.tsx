import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { forgotPassword } from "@/app/auth/actions";

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Reset your password</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">Enter your email and we&apos;ll send you a link to choose a new password.</p>
      <AuthForm action={forgotPassword} submitLabel="Send reset link" fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }]} />
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-medium text-brand-600 hover:text-brand-500">Back to log in</Link>
      </p>
    </>
  );
}
