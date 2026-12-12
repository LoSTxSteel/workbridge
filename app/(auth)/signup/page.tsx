import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { signUp } from "@/app/auth/actions";

export default function SignupPage() {
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Create your Worksbridge account</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">Free for 14 days once your account is approved — no card needed. You&apos;ll be the owner and can invite your team later. <a href="/pricing" className="font-medium text-brand-600 hover:text-brand-500">See prices</a></p>
      <AuthForm
        action={signUp}
        submitLabel="Create account"
        fields={[
          { name: "full_name", label: "Your name", autoComplete: "name" },
          { name: "business_name", label: "Business name", autoComplete: "organization" },
          { name: "email", label: "Work email", type: "email", autoComplete: "email" },
          { name: "password", label: "Password", type: "password", autoComplete: "new-password", hint: "At least 8 characters." },
        ]}
      />
      <p className="mt-4 text-xs text-slate-500">
        By creating an account you agree to our <a href="/terms" className="font-medium text-brand-600 underline">terms of service</a> and <a href="/privacy" className="font-medium text-brand-600 underline">privacy notice</a>.
      </p>
      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account? <Link href="/login" className="font-medium text-brand-600 hover:text-brand-500">Log in</Link>
      </p>
    </>
  );
}
