import Link from "next/link";
import { HardHat } from "lucide-react";
import { AuthForm } from "@/components/AuthForm";
import { logIn } from "@/app/auth/actions";

export const metadata = { title: "Employee login · Worksbridge" };

// For staff whose employer invited them. Same secure login, written for employees.
export default function EmployeeLoginPage() {
  return (
    <>
      <h1 className="flex items-center gap-2 text-xl font-semibold text-slate-900"><HardHat className="h-5 w-5 text-brand-600" aria-hidden /> Employee login</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">See the jobs you&apos;re on: sites, dates and what&apos;s involved.</p>
      <AuthForm
        action={logIn}
        submitLabel="Log in"
        fields={[
          { name: "email", label: "Email", type: "email", autoComplete: "email" },
          { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
        ]}
      />
      <div className="mt-6 space-y-2 text-sm text-slate-600">
        <p><strong className="text-slate-900">First time?</strong> Your employer sends you an invite email. Click the link in it to choose your password.</p>
        <p className="flex justify-between">
          <Link href="/forgot-password" className="font-medium text-brand-600 hover:text-brand-500">Forgot password?</Link>
          <Link href="/login" className="font-medium text-brand-600 hover:text-brand-500">Business owner login</Link>
        </p>
      </div>
    </>
  );
}
