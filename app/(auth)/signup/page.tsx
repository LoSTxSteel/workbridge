import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { signUp } from "@/app/auth/actions";

export default function SignupPage() {
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Create your Workbridge account</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">You&apos;ll be the owner of your business&apos;s account and can invite your team later.</p>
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
      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account? <Link href="/login" className="font-medium text-brand-600 hover:text-brand-500">Log in</Link>
      </p>
    </>
  );
}
