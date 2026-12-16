import Link from "next/link";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { billingState } from "@/lib/plans";
import { TrialNudge } from "@/components/TrialNudge";
import { AppShell } from "@/components/AppShell";
import { unreadCount } from "@/lib/dashboard";
import { createClient, getCurrentMember, mfaExpired, needsMfa } from "@/lib/supabase/server";
import { SupportChatUser } from "@/components/SupportChat";
import { SetupScreen } from "./setup/SetupScreen";
import { signOut } from "@/app/auth/actions";
import { SubmitButton } from "@/components/SubmitButton";

// Everything inside this folder requires a logged-in member of a business.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // All at once rather than one after another: each is a trip to the database or login server.
  const [me, unread, mfaNeeded, mfaOld] = await Promise.all([getCurrentMember(), unreadCount(), needsMfa(), mfaExpired()]);
  if (!me) redirect("/login");
  // Admin "not seen for 14 days" list. Runs after the page is sent, and only for logged-in people
  // (uptime checks hitting this page used to make a failed database call every 5 minutes).
  const supabaseForSeen = await createClient();
  after(() => supabaseForSeen.rpc("touch_last_seen"));
  if (mfaNeeded) redirect("/login/verify"); // 2FA on but no code yet this session
  if (mfaOld) redirect("/auth/expired"); // code too old: 12 hours, or 14 days on a remembered device

  const business = me.member?.business;
  if (!business) {
    const { error } = await (await createClient()).auth.getUser(); // asks the login server: is this login still live?
    if (error) redirect("/login");
    return <Notice title="You're not part of a business yet">You&apos;re logged in as {me.email}. Ask your employer to add you to their Worksbridge account, then log in again.</Notice>;
  }
  // The database also blocks all business data until approval; this screen just explains why.
  if (business.status === "pending") {
    return <Notice title="Your account is awaiting approval">Thanks for signing up {business.name}. Our team is reviewing your account and you&apos;ll be able to use Worksbridge as soon as it&apos;s approved.</Notice>;
  }
  if (business.status !== "active") {
    return <Notice title="This account isn't active">The Worksbridge account for {business.name} is {business.status}. Please contact Worksbridge support if you think this is a mistake.</Notice>;
  }

  const role = me.member!.role;
  const billing = billingState(business);
  const path = (await headers()).get("x-pathname") ?? "/";
  // First login: the owner must give the business's contact, company and VAT details before anything else.
  if (role === "owner" && !business.setup_completed_at) return <SetupScreen business={business} email={me.email} />;
  // Trial over or subscription ended: the database already hides the data; here we explain and point to billing.
  if (!billing.ok && !path.startsWith("/billing") && !path.startsWith("/account")) {
    if (role !== "owner" && role !== "admin") {
      return <Notice title="Worksbridge is paused for your business">{business.name}&apos;s subscription needs renewing. Please ask the business owner to choose a plan.</Notice>;
    }
    return (
      <Notice title="Your free trial has ended">
        Choose a plan to carry on using Worksbridge. Nothing has been deleted.{" "}
        <Link href="/billing" className="font-semibold text-brand-600 underline">Choose a plan</Link>
      </Notice>
    );
  }
  const alertCount = role === "employee" ? 0 : unread;
  return (
    <AppShell
      alertCount={alertCount}
      user={{ name: me.member!.full_name || me.email, role: me.member!.role, businessName: business.name, pro: billing.hasDocuments, demo: business.is_demo, pinScope: `${me.userId}:${business.id}`, newFirm: Boolean(business.setup_completed_at && Date.now() - Date.parse(business.setup_completed_at) < 14 * 86_400_000) }}
    >
      {billing.inTrial && billing.trialLeft <= 7 && (role === "owner" || role === "admin") && (
        <p className="mb-4 rounded-xl bg-blue-50 px-4 py-3 text-sm text-slate-700">
          {billing.trialLeft} day{billing.trialLeft === 1 ? "" : "s"} left in your free trial.{" "}
          <Link href="/billing" className="font-semibold text-brand-600 hover:text-brand-500">Choose a plan</Link>
        </p>
      )}
      {/* From day 10 of the 14-day trial: an optional pop-up reminder (not on the billing page itself). */}
      {billing.inTrial && billing.trialLeft <= 4 && (role === "owner" || role === "admin") && !path.startsWith("/billing") && (
        <TrialNudge daysLeft={billing.trialLeft} initiallyHidden={(await cookies()).has("wb_trial_nudge")} />
      )}
      {billing.pastDue && (role === "owner" || role === "admin") && (
        <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Your last payment failed. <Link href="/billing" className="font-semibold underline">Update payment details</Link> to keep access.
        </p>
      )}
      <SupportChatUser email={me.email} name={me.member!.full_name ?? ""} company={business.name} />
      {children}
    </AppShell>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="max-w-md rounded-xl border border-slate-200 bg-card p-8 text-center shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">{children}</p>
        <form action={signOut} className="mt-6">
          <SubmitButton className="rounded-full bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-500">Log out</SubmitButton>
        </form>
      </div>
    </div>
  );
}
