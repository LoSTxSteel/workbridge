import { AuthForm } from "@/components/AuthForm";
import { PASSWORD_HINT } from "@/lib/password";
import { updatePassword } from "@/app/auth/actions";

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="text-xl font-semibold text-slate-900">Choose a new password</h1>
      <p className="mb-6 mt-1 text-sm text-slate-500">You&apos;ll be logged in once it&apos;s saved.</p>
      <AuthForm
        action={updatePassword}
        submitLabel="Save new password"
        fields={[
          { name: "password", label: "New password", type: "password", autoComplete: "new-password", hint: PASSWORD_HINT },
          { name: "confirm", label: "Type it again", type: "password", autoComplete: "new-password" },
        ]}
      />
    </>
  );
}
