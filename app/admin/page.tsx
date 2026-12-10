import { notFound } from "next/navigation";
import { Logo } from "@/components/AppShell";
import { Badge, type Tone } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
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
};

const TONE: Record<Row["status"], Tone> = { pending: "amber", active: "green", rejected: "red", suspended: "grey" };

// Workbridge staff only: approve, reject or suspend business accounts.
export default async function AdminPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("businesses_for_review");
  if (error) notFound(); // not a platform admin (or not logged in): pretend the page doesn't exist
  const rows = (data ?? []) as Row[];
  const pending = rows.filter((r) => r.status === "pending").length;

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <Logo />
        <div>
          <h1 className="text-xl font-bold text-slate-900">Business accounts</h1>
          <p className="text-sm text-slate-500">{pending} waiting for review</p>
        </div>
      </div>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-card p-4 shadow-sm sm:flex-row sm:items-center">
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
              </p>
            </div>
            <form action={reviewBusiness} className="flex gap-2">
              <input type="hidden" name="id" value={r.id} />
              {r.status !== "active" && (
                <button name="status" value="active" className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-500">
                  Approve
                </button>
              )}
              {r.status === "pending" && (
                <button name="status" value="rejected" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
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
              <button className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">
                {r.billing_status === "comped" ? "Remove free access" : "Give free access"}
              </button>
            </form>
          </li>
        ))}
        {rows.length === 0 && <li className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">No businesses have signed up yet.</li>}
      </ul>
    </div>
  );
}
