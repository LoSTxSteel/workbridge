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
  last_login: string | null;
  owner_marketing: boolean;
};

const DAY = 86_400_000;
const daysAgo = (d: string | null) => (d ? Math.floor((Date.now() - new Date(d).getTime()) / DAY) : null);
const seen = (d: string | null) => { const n = daysAgo(d); return n === null ? "never logged in" : n === 0 ? "last seen today" : n === 1 ? "last seen yesterday" : `last seen ${n} days ago`; };
// Active accounts nobody has used for 14+ days: worth a friendly email.
const quiet = (r: Row) => r.status === "active" && (daysAgo(r.last_login) ?? 999) >= 14;

const TONE: Record<Row["status"], Tone> = { pending: "amber", active: "green", rejected: "red", suspended: "grey" };

// Worksbridge staff only: approve, reject or suspend business accounts.
export const metadata = { title: "Admin · Worksbridge", robots: { index: false } };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ show?: string; sort?: string }> }) {
  if (!(await getCurrentMember())) redirect("/admin/login");
  if (await needsMfa()) redirect("/login/verify?next=/admin");
  const { show = "all", sort = "newest" } = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("businesses_for_review");
  if (error) notFound(); // not a platform admin (or not logged in): pretend the page doesn't exist
  const rows = (data ?? []) as Row[];
  const pending = rows.filter((r) => r.status === "pending").length;
  const count = (f: (r: Row) => boolean) => rows.filter(f).length;
  const FILTERS: [string, string, (r: Row) => boolean][] = [
    ["all", "All", () => true],
    ["pending", "Waiting for review", (r) => r.status === "pending"],
    ["quiet", "Not seen for 14+ days", quiet],
    ["paying", "Paying", (r) => r.billing_status === "active"],
    ["trial", "On trial", (r) => r.billing_status === "trialing" && r.status === "active"],
    ["problem", "Payment problem", (r) => ["past_due", "unpaid", "canceled"].includes(r.billing_status)],
    ["free", "Free access", (r) => r.billing_status === "comped"],
    ["suspended", "Suspended / rejected", (r) => r.status === "suspended" || r.status === "rejected"],
  ];
  const SORTS: [string, string, (a: Row, b: Row) => number][] = [
    ["newest", "Newest sign-up", (a, b) => b.created_at.localeCompare(a.created_at)],
    ["seen", "Last seen (recent first)", (a, b) => (b.last_login ?? "").localeCompare(a.last_login ?? "")],
    ["quietest", "Longest since seen", (a, b) => (a.last_login ?? "").localeCompare(b.last_login ?? "")],
    ["name", "Name A to Z", (a, b) => a.name.localeCompare(b.name)],
  ];
  const shown = rows.filter((FILTERS.find((f) => f[0] === show) ?? FILTERS[0])[2]).sort((SORTS.find((x) => x[0] === sort) ?? SORTS[0])[2]);
  const quietRows = rows.filter(quiet);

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
      {quietRows.length > 0 && show !== "quiet" && (
        <a href="/admin?show=quiet&sort=quietest" className="mb-4 block rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 hover:bg-amber-100">
          <strong>{quietRows.length} active {quietRows.length === 1 ? "business hasn't" : "businesses haven't"} been seen for 14 days or more.</strong> Worth a friendly email. Show them
        </a>
      )}
      <nav className="mb-4 flex flex-wrap gap-2 text-sm" aria-label="Filter businesses">
        {FILTERS.map(([key, label, f]) => (
          <a key={key} href={`/admin?show=${key}`} aria-current={show === key ? "page" : undefined}
             className={`rounded-full px-3 py-1.5 font-medium ${show === key ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
            {label} ({count(f)})
          </a>
        ))}
      </nav>
      <form className="mb-4 flex items-center gap-2 text-sm">
        <input type="hidden" name="show" value={show} />
        <label htmlFor="sort" className="text-slate-600">Sort by</label>
        <select id="sort" name="sort" defaultValue={sort} className="rounded-lg border border-slate-300 bg-card px-2 py-1.5">
          {SORTS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <button className="rounded-full border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50">Apply</button>
      </form>
      <ul className="space-y-3">
        {shown.map((r) => (
          <li key={r.id} className="rounded-xl border border-slate-200 bg-card p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <a href={`/admin/${r.id}`} className="font-semibold text-slate-900 hover:text-brand-600 hover:underline">{r.name}</a>
                <a href={`/admin/${r.id}`} className="text-xs font-medium text-brand-600 hover:underline">Open support view</a>
                <Badge tone={TONE[r.status]}>{r.status}</Badge>
                {!r.owner_email_confirmed && <Badge tone="grey">email not confirmed</Badge>}
                {quiet(r) && <Badge tone="amber">not seen {daysAgo(r.last_login) === null ? "yet" : `for ${daysAgo(r.last_login)} days`}</Badge>}
                {r.owner_marketing && <Badge tone="green">OK to email offers</Badge>}
              </div>
              <p className="truncate text-sm text-slate-600">
                {r.owner_name || "No name"} · {r.owner_email ? <a href={`mailto:${r.owner_email}?subject=${encodeURIComponent(`Checking in from Worksbridge`)}`} className="text-brand-600 hover:underline">{r.owner_email}</a> : "no owner"}
              </p>
              <p className="text-xs text-slate-500">
                Signed up {formatDate(new Date(r.created_at))} · <strong className="font-medium text-slate-700">{seen(r.last_login)}</strong>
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
