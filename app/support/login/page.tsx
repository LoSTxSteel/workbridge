import { ShieldCheck } from "lucide-react";
import { Logo } from "@/components/AppShell";
import { AuthForm } from "@/components/AuthForm";
import { adminLogIn } from "@/app/auth/actions";

export const metadata = { title: "Support login · Worksbridge", robots: { index: false } };

// Worksbridge staff only. Business owners use the normal /login.
export default function SupportLoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-card p-8 shadow-sm">
        <Logo />
        <h1 className="mt-6 flex items-center gap-2 text-xl font-semibold text-slate-900"><ShieldCheck className="h-5 w-5 text-brand-600" aria-hidden /> Support login</h1>
        <p className="mb-6 mt-1 text-sm text-slate-500">For the Worksbridge support team. Customers log in at the normal login page.</p>
        <AuthForm
          action={adminLogIn}
          submitLabel="Log in to support"
          fields={[
            { name: "email", label: "Email", type: "email", autoComplete: "email" },
            { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
          ]}
        />
      </div>
    </div>
  );
}
