import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock, Unlock } from "lucide-react";
import { Badge, Card, type Tone } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { SupportHeader, supportAccess } from "../SupportHeader";
import { isUuid } from "@/lib/validate";
import { LoginFixes, StatusForm } from "./SupportForms";
import type { Member } from "./actions";

export const metadata = { title: "Support · Worksbridge", robots: { index: false } };

type Detail = {
  business: { id: string; name: string; status: string; plan: string; billing_status: string; trial_ends_at: string | null; support_access_until: string | null; created_at: string; email: string | null; phone: string | null };
  members: Member[];
  counts: Record<string, number>;
  log: { at: string; action: string; detail: string | null; by_support: boolean }[];
};

const TONE: Record<string, Tone> = { pending: "amber", active: "green", rejected: "red", suspended: "grey" };
const when = (d: string | null) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "never");
const LABELS: Record<string, string> = { customers: "Customers", employees: "Employees", jobs: "Jobs", vehicles: "Vehicles", plant_hire: "Plant hire", owned_plant: "Owned plant", transactions: "Finance entries", expenses: "Expenses" };

/** Worksbridge support view of one firm: account details, login fixes, suspend, and import (only while the firm allows it). */
export default async function SupportFirmPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const access = await supportAccess(`/support/${id}`);
  const { data, error } = await (await createClient()).rpc("admin_firm_detail", { bid: id });
  if (error || !data) notFound(); // not support, or no such firm
  const d = data as Detail;
  const b = d.business;
  const open = !!b.support_access_until && new Date(b.support_access_until) > new Date();

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-8">
      <SupportHeader access={access} tab="firms" />
      <Link href="/support" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden /> All firms</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold text-slate-900">{b.name}</h1>
        <Badge tone={TONE[b.status] ?? "grey"}>{b.status.charAt(0).toUpperCase() + b.status.slice(1)}</Badge>
      </div>
      <p className="-mt-4 text-sm text-slate-500">
        Signed up {formatDate(new Date(b.created_at))} · {b.billing_status === "comped" ? "Free account" : `${b.plan} plan, ${b.billing_status.replace("_", " ")}`}
        {b.billing_status === "trialing" && b.trial_ends_at && ` until ${formatDate(new Date(b.trial_ends_at))}`}
        {b.email && <> · <a href={`mailto:${b.email}`} className="text-brand-600 hover:underline">{b.email}</a></>}
        {b.phone && ` · ${b.phone}`}
      </p>

      <div className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${open ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-slate-200 bg-card text-slate-700"}`}>
        {open ? <Unlock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden /> : <Lock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />}
        <div className="flex-1">
          {open ? <><strong>They&apos;ve let support in</strong> until {when(b.support_access_until)}. You can import data for them.</>
            : <><strong>Support access is off.</strong> To import data for them, ask the owner to go to Settings → Support access and allow it. You can still see account details and fix logins.</>}
        </div>
        {open && access.import && <Link href={`/support/${id}/import`} className="shrink-0 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Import data</Link>}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Logins" subtitle="Everyone who can log in to this firm. Every fix is logged and the owner can see it.">
            <ul className="divide-y divide-slate-100">
              {d.members.map((m) => (
                <li key={m.user_id} className="py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-900">{m.full_name || "No name"}</span>
                    <Badge tone="grey">{m.role.charAt(0).toUpperCase() + m.role.slice(1)}</Badge>
                    {!m.confirmed && <Badge tone="amber">Email not confirmed</Badge>}
                    {m.two_factor && <Badge tone="green">2-step on</Badge>}
                    {m.other_firms > 0 && <Badge tone="blue">Also in {m.other_firms} other firm{m.other_firms > 1 ? "s" : ""}</Badge>}
                  </div>
                  <p className="text-sm text-slate-600">{m.email} · last logged in {when(m.last_sign_in_at)}</p>
                  {access.logins && <LoginFixes bid={id} userId={m.user_id} confirmed={m.confirmed} twoFactor={m.two_factor} otherFirms={m.other_firms} />}
                </li>
              ))}
              {d.members.length === 0 && <li className="py-3 text-sm text-slate-500">No logins yet.</li>}
            </ul>
          </Card>

          <Card title="Support log" subtitle="What support did and when access was allowed. The firm's owners and admins see the same list.">
            {d.log.length === 0 ? <p className="text-sm text-slate-500">Nothing yet.</p> : (
              <ul className="space-y-2 text-sm">
                {d.log.map((l, i) => (
                  <li key={i} className="flex flex-wrap gap-x-3">
                    <span className="w-36 shrink-0 text-slate-500">{when(l.at)}</span>
                    <span className="font-medium text-slate-900">{l.action}</span>
                    {l.detail && <span className="text-slate-600">{l.detail}</span>}
                    <span className="text-xs text-slate-400">{l.by_support ? "by support" : "by the firm"}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="What they've stored" subtitle="Counts only. Their records stay private.">
            <dl className="grid grid-cols-2 gap-2 text-sm">
              {Object.entries(d.counts).map(([k, v]) => (
                <div key={k} className="rounded-lg bg-slate-50 px-3 py-2"><dt className="text-xs text-slate-500">{LABELS[k] ?? k}</dt><dd className="font-semibold text-slate-900">{v}</dd></div>
              ))}
            </dl>
          </Card>
          {access.suspend && <Card title={b.status === "suspended" ? "Reactivate" : "Suspend"} subtitle={b.status === "suspended" ? "Lets everyone in this firm log in again." : "Locks everyone in this firm out straight away. Their data is kept."}>
            <StatusForm bid={id} suspended={b.status === "suspended"} />
          </Card>}
        </div>
      </div>
    </div>
  );
}
