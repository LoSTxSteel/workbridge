import { notFound, redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/auth/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { AddDays, EditBusiness } from "./EditBusiness";
import { Logo } from "@/components/AppShell";
import { Badge, type Tone } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { createClient, getCurrentMember, needsMfa } from "@/lib/supabase/server";
import { reviewBusiness, setComplimentary } from "./actions";

type Row = {
  id: string;
  name: string;
  status: "pending" | "active" | "rejected" | "suspended";
  created_at: string;
  reviewed_at: string | null;
  owner_name: string | null;
  owner_email: string | null;
  owner_email_confirmed: boolean;
  plan: string;
  billing_status: string;
  trial_ends_at: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  company_number: string | null;
  vat_number: string | null;
  member_count: number;
  current_period_end: string | null;
};

const TONE: Record<Row["status"], Tone> = { pending: "amber", active: "green", rejected: "red", suspended: "grey" };

// Worksbridge staff only: approve, reject or suspend business accounts.
export const metadata = { title: "Admin · Worksbridge", robots: { index: false } };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  if (!(await getCurrentMember())) redirect("/admin/login");
  if (await needsMfa()) redirect("/login/verify?next=/admin");
  const { show = "all" } = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("businesses_for_review");
  if (error) notFound(); // not a platform admin (or not logged in): pretend the page doesn't exist
  const rows = (data ?? []) as Row[];
  const pending = rows.filter((r) => r.status === "pending").length;
  const count = (f: (r: Row) => boolean) => rows.filter(f).length;
  const FILTERS: [string, string, (r: Row) => boolean][] = [
    ["all", "All", () => true],
    ["pending", "Waiting for review", (r) => r.status === "pending"],
    ["paying", "Paying", (r) => r.billing_status === "active"],
    ["trial", "On trial", (r) => r.billing_status === "trialing" && r.status === "active"],
    ["problem", "Payment problem", (r) => ["past_due", "unpaid", "canceled"].includes(r.billing_status)],
    ["free", "Free access", (r) => r.billing_status === "comped"],
    ["suspended", "Suspended / rejected", (r) => r.status === "suspended" || r.status === "rejected"],
  ];
  const shown = rows.filter((FILTERS.find((f) => f[0] === show) ?? FILTERS[0])[2]);

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <Logo />
        <div className="flex-1">
          <h1 className="text-xl font-bold text-slate-900">Worksbridge admin</h1>
          <p className="text-sm text-slate-500">{rows.length} businesses · {pending} waiting for review</p>
        </div>
        <form action={signOut}>
          <SubmitButton className="rounded-full border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><LogOut className="h-4 w-4" aria-hidden /> Log out</SubmitButton>
        </form>
      </div>
      <nav className="mb-4 flex flex-wrap gap-2 text-sm" aria-label="Filter businesses">
        {FILTERS.map(([key, label, f]) => (
          <a key={key} href={`/admin?show=${key}`} aria-current={show === key ? "page" : undefined}
             className={`rounded-full px-3 py-1.5 font-medium ${show === key ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
            {label} ({count(f)})
          </a>
        ))}
      </nav>
      <ul className="space-y-3">
        {shown.map((r) => (
          <li key={r.id} className="rounded-xl border border-slate-200 bg-card p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-slate-900">{r.name}</p>
                <Badge tone={TONE[r.status]}>{r.status}</Badge>
                {!r.owner_email_confirmed && <Badge tone="grey">email not confirmed</Badge>}
              </div>
              <p className="truncate text-sm text-slate-600">
                {r.owner_name || "No name"} · {r.owner_email ?? "no owner"}
              </p>
              <p className="text-xs text-slate-500">
                Signed up {formatDate(new Date(r.created_at))}
                {r.reviewed_at && ` · reviewed ${formatDate(new Date(r.reviewed_at))}`}
                {` · ${r.billing_status === "comped" ? "complimentary" : `${r.plan}, ${r.billing_status}`}`}
                {r.billing_status === "trialing" && r.trial_ends_at && ` until ${formatDate(new Date(r.trial_ends_at))}`}
                {r.billing_status === "active" && r.current_period_end && ` · renews ${formatDate(new Date(r.current_period_end))}`}
                {` · ${r.member_count} ${r.member_count === 1 ? "login" : "logins"}`}
              </p>
            </div>
            <form action={reviewBusiness} className="flex gap-2">
              <input type="hidden" name="id" value={r.id} />
              {r.status !== "active" && (
                <button name="status" value="active" className="rounded-full bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-500">
                  Approve
                </button>
              )}
              {r.status === "pending" && (
                <button name="status" value="rejected" className="rounded-full border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                  Reject
                </button>
              )}
              {r.status === "active" && (
                <button name="status" value="suspended" className="rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50">
                  Suspend
                </button>
              )}
            </form>
            <form action={setComplimentary}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="comped" value={r.billing_status === "comped" ? "0" : "1"} />
              <button className="rounded-full border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">
                {r.billing_status === "comped" ? "Remove free access" : "Give free access"}
              </button>
            </form>
          </div>
          {r.status === "active" && r.billing_status !== "comped" && (
            <div className="mt-3 border-t border-slate-100 pt-3"><AddDays id={r.id} paying={r.billing_status === "active" || r.billing_status === "past_due"} /></div>
          )}
          <details className="mt-3 border-t border-slate-100 pt-3">
            <summary className="cursor-pointer text-sm font-medium text-brand-600 hover:text-brand-500">Edit company details</summary>
            <div className="mt-3"><EditBusiness b={r} /></div>
          </details>
          </li>
        ))}
        {shown.length === 0 && rows.length > 0 && <li className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">No businesses in this list.</li>}
        {rows.length === 0 && <li className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">No businesses have signed up yet.</li>}
      </ul>
    </div>
  );
}
