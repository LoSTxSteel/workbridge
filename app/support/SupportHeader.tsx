import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LogOut } from "lucide-react";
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

export function SupportHeader({ access, tab }: { access: Access; tab: "firms" | "team" }) {
  const link = (href: string, label: string, on: boolean) => (
    <Link href={href} aria-current={on ? "page" : undefined}
      className={`rounded-full px-4 py-1.5 text-sm font-medium ${on ? "bg-card text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>{label}</Link>
  );
  return (
    <div className="mb-6 flex flex-wrap items-center gap-4">
      <Logo />
      <div className="flex-1">
        <h1 className="text-xl font-bold text-slate-900">Worksbridge support</h1>
        <p className="text-sm text-slate-500">You&apos;re signed in as {access.level}</p>
      </div>
      <nav className="inline-flex rounded-full bg-slate-100 p-1" aria-label="Support sections">
        {link("/support", "Firms", tab === "firms")}
        {access.team && link("/support/team", "Team", tab === "team")}
      </nav>
      <form action={signOut}>
        <SubmitButton className="rounded-full border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><LogOut className="h-4 w-4" aria-hidden /> Log out</SubmitButton>
      </form>
    </div>
  );
}
