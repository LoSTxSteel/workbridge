import Link from "next/link";
import { PASSWORD_HINT } from "@/lib/password";
import { AuthForm } from "@/components/AuthForm";
import { signUp } from "@/app/auth/actions";
import { REF_CODE } from "@/lib/referrals";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const ref = REF_CODE.test((await searchParams).ref ?? "") ? (await searchParams).ref! : null;
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Create your Worksbridge account</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">Free for 14 days once your account is approved — no card needed. You&apos;ll be the owner and can invite your team later. <a href="/pricing" className="font-medium text-brand-600 hover:text-brand-500">See prices</a></p>
      {ref && <p className="mb-5 rounded-lg bg-mint px-4 py-3 text-sm font-medium text-slate-800">You were invited by another firm. When you subscribe after your trial, you both get a month&apos;s subscription off.</p>}
      <AuthForm
        action={signUp.bind(null, ref)}
        submitLabel="Create account"
        fields={[
          { name: "full_name", label: "Your name", autoComplete: "name" },
          { name: "business_name", label: "Business name", autoComplete: "organization" },
          { name: "company_number", label: "Companies House number", autoComplete: "off", hint: "8 characters, like 01234567 or SC123456. Leave blank if you tick the box below.", required: false },
          { name: "sole_trader", type: "checkbox", label: "We're a sole trader or partnership, so we don't have a company number" },
          { name: "email", label: "Work email", type: "email", autoComplete: "email" },
          { name: "password", label: "Password", type: "password", autoComplete: "new-password", hint: PASSWORD_HINT },
          { name: "terms", type: "checkbox", label: <>I agree to the <a href="/terms" target="_blank" className="font-medium text-brand-600 underline">terms of service</a> and have read the <a href="/privacy" target="_blank" className="font-medium text-brand-600 underline">privacy notice</a>. <span className="text-red-600">(required)</span></> },
          { name: "marketing", type: "checkbox", label: "Send me tips, product news and offers by email (optional)", hint: "You'll still get emails about your account and trial. Unsubscribe any time." },
        ]}
      />
      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account? <Link href="/login" className="font-medium text-brand-600 hover:text-brand-500">Log in</Link>
      </p>
    </>
  );
}
