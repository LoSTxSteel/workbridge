import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getDemoData } from "@/lib/demo-data";
import { urgency } from "@/lib/dates";
import { getCurrentMember } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";

// Everything inside this folder requires a logged-in member of a business.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await getCurrentMember();
  if (!me) redirect("/login");

  if (!me.member?.business) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-slate-900">You&apos;re not part of a business yet</h1>
          <p className="mt-2 text-sm text-slate-500">
            You&apos;re logged in as {me.email}. Ask your employer to add you to their Workbridge account, then log in again.
          </p>
          <form action={signOut} className="mt-6">
            <button className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-500">Log out</button>
          </form>
        </div>
      </div>
    );
  }

  const today = new Date();
  const alertCount = getDemoData(today).reminders.filter((r) => urgency(r.due, today) !== "upcoming").length;
  return (
    <AppShell
      alertCount={alertCount}
      user={{ name: me.member.full_name || me.email, role: me.member.role, businessName: me.member.business.name }}
    >
      {children}
    </AppShell>
  );
}
