import { redirect } from "next/navigation";
import { PASSWORD_HINT } from "@/lib/password";
import { AuthForm } from "@/components/AuthForm";
import { updatePassword } from "@/app/auth/actions";
import { getCurrentMember } from "@/lib/supabase/server";

// First visit after accepting an invite: the employee chooses their own password.
export default async function WelcomePage() {
  const me = await getCurrentMember();
  if (!me) redirect("/login");
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Welcome{me.member?.business ? ` to ${me.member.business.name}` : ""}</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">Choose a password for <strong>{me.email}</strong>. You&apos;ll use it with this email to log in from now on.</p>
      <AuthForm
        action={updatePassword}
        submitLabel="Save password and continue"
        fields={[
          { name: "password", label: "Password", type: "password", autoComplete: "new-password", hint: PASSWORD_HINT },
          { name: "confirm", label: "Type it again", type: "password", autoComplete: "new-password" },
        ]}
      />
    </>
  );
}
