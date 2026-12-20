import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Activity, CreditCard, LayoutDashboard, LogOut, Repeat, Search, ShieldCheck, Users } from "lucide-react";
import { signOut } from "@/app/auth/actions";
import { Logo } from "@/components/AppShell";
import { SubmitButton } from "@/components/SubmitButton";
import { createClient, getCurrentMember, needsMfa } from "@/lib/supabase/server";

export type Access = { level: string; rank: number; owner: boolean; logins: boolean; import: boolean; suspend: boolean; billing: boolean; team: boolean };

/** Every support page starts here: logged in, 2FA used this session, in the support team. Returns what this person may do. */
export async function supportAccess(next: string): Promise<Access> {
  if (!(await getCurrentMember())) redirect("/support/login");
  if (await needsMfa()) redirect(`/login/verify?next=${encodeURIComponent(next)}`);
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_support_access");
  if (data) return data as Access;
  const { data: staff } = await supabase.rpc("am_support_staff");
  if (staff === true) redirect("/support/setup"); // in the team but no 2FA yet
  notFound(); // not support: pretend the page doesn't exist
}

export type Section = "overview" | "customers" | "subscriptions" | "billing" | "activity" | "team";

const NAV: [Section, string, string, typeof LayoutDashboard][] = [
  ["overview", "/support", "Overview", LayoutDashboard],
  ["customers", "/support/customers", "Customers", Users],
  ["subscriptions", "/support/subscriptions", "Subscriptions", Repeat],
  ["billing", "/support/billing", "Billing & payments", CreditCard],
  ["activity", "/support/activity", "Account activity", Activity],
];

/** The support console frame: sidebar on desktop, a scrolling tab row on phones, and a search box that finds any customer. */
export function SupportShell({ access, section, children }: { access: Access; section: Section; children: React.ReactNode }) {
  const items = access.team ? [...NAV, ["team", "/support/team", "Support team", ShieldCheck] as (typeof NAV)[number]] : NAV;
  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <aside className="border-b border-slate-200 bg-card lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-2.5 px-4 py-4 lg:px-5 lg:py-5">
          <Logo />
          <div className="min-w-0">
            <p className="font-display text-[15px] font-extrabold leading-tight text-slate-900">Worksbridge</p>
            <p className="text-xs text-slate-500">Support console</p>
          </div>
        </div>
        <nav aria-label="Support" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:overflow-visible lg:pb-0">
          {items.map(([key, href, label, Icon]) => (
            <Link key={key} href={href} aria-current={section === key ? "page" : undefined}
              className={`flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium ${section === key ? "bg-mint text-brand-600" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"}`}>
              <Icon className="h-4 w-4" aria-hidden />{label}
            </Link>
          ))}
        </nav>
        <div className="hidden border-t border-slate-100 p-4 lg:block">
          <p className="text-xs text-slate-500">Signed in as</p>
          <p className="text-sm font-medium text-slate-900">{access.level}</p>
          <form action={signOut} className="mt-2">
            <SubmitButton className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"><LogOut className="h-4 w-4" aria-hidden /> Log out</SubmitButton>
          </form>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-card/90 px-4 py-3 backdrop-blur sm:px-8">
          <form action="/support/customers" className="relative w-full max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input name="q" type="search" placeholder="Find a customer: name, email, company or account ID" aria-label="Find a customer"
              className="w-full rounded-md border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-card" />
          </form>
          <form action={signOut} className="ml-auto lg:hidden">
            <SubmitButton aria-label="Log out" className="rounded-md p-2 text-slate-600 hover:bg-slate-100"><LogOut className="h-4 w-4" aria-hidden /></SubmitButton>
          </form>
        </header>
        <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">{children}</main>
      </div>
    </div>
  );
}

/** Page title row: heading, one line of context, optional actions on the right. */
export function PageTitle({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
      </div>
      {children}
    </div>
  );
}
