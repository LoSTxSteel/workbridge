import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { unreadCount } from "@/lib/dashboard";
import { getCurrentMember } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { SubmitButton } from "@/components/SubmitButton";

// Everything inside this folder requires a logged-in member of a business.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [me, unread] = await Promise.all([getCurrentMember(), unreadCount()]); // in parallel: each is a trip to the database
  if (!me) redirect("/login");

  const business = me.member?.business;
  if (!business) {
    return <Notice title="You're not part of a business yet">You&apos;re logged in as {me.email}. Ask your employer to add you to their Workbridge account, then log in again.</Notice>;
  }
  // The database also blocks all business data until approval; this screen just explains why.
  if (business.status === "pending") {
    return <Notice title="Your account is awaiting approval">Thanks for signing up {business.name}. Our team is reviewing your account and you&apos;ll be able to use Workbridge as soon as it&apos;s approved.</Notice>;
  }
  if (business.status !== "active") {
    return <Notice title="This account isn't active">The Workbridge account for {business.name} is {business.status}. Please contact Workbridge support if you think this is a mistake.</Notice>;
  }

  const alertCount = me.member!.role === "employee" ? 0 : unread;
  return (
    <AppShell
      alertCount={alertCount}
      user={{ name: me.member!.full_name || me.email, role: me.member!.role, businessName: business.name }}
    >
      {children}
    </AppShell>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-card p-8 text-center shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">{children}</p>
        <form action={signOut} className="mt-6">
          <SubmitButton className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-500">Log out</SubmitButton>
        </form>
      </div>
    </div>
  );
}
