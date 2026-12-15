import Link from "next/link";
import { PASSWORD_HINT } from "@/lib/password";
import { AuthForm } from "@/components/AuthForm";
import { joinTeam } from "@/app/auth/actions";

export default function JoinPage() {
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Join your team on Worksbridge</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">Use the email address your employer added for you. Setting up a new business? <Link href="/signup" className="font-medium text-brand-600 hover:text-brand-500">Sign up here</Link>.</p>
      <AuthForm
        action={joinTeam}
        submitLabel="Create my login"
        fields={[
          { name: "full_name", label: "Your name", autoComplete: "name" },
          { name: "email", label: "Email", type: "email", autoComplete: "email" },
          { name: "password", label: "Password", type: "password", autoComplete: "new-password", hint: PASSWORD_HINT },
        ]}
      />
      <p className="mt-6 text-center text-sm text-slate-500">
        Already have a login? <Link href="/login" className="font-medium text-brand-600 hover:text-brand-500">Log in</Link>
      </p>
    </>
  );
}
