import Link from "next/link";
import { notFound } from "next/navigation";
import { Hammer, Plus, Search, Undo2, Upload } from "lucide-react";
import { IMPORTABLE } from "@/lib/importer";
import { COMING_IN, NAV } from "@/lib/nav";
import { getResource, selectFor } from "@/lib/resources";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { display } from "@/components/records/display";
import { MyExpenses } from "../expenses-mine/MyExpenses";
import { PayBackPanel } from "../expenses-mine/PayBackPanel";
import { UploadCertificateButton } from "./[id]/PlantUpload";
import { AddForm, SCAN } from "./new/AddForm";
import { ScanUpload } from "@/components/ScanUpload";
import { certificateMailto } from "./[id]/plantActions";
import { CertificateButton, type Cert } from "@/components/CertificateViewer";
import { formatDate } from "@/lib/dates";

const JOB_GROUPS = [["in_progress", "In progress"], ["planned", "Planned"], ["on_hold", "On hold"], ["completed", "Completed"], ["cancelled", "Cancelled"]];

export default async function SectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ section: string }>;
  searchParams: Promise<{ q?: string; archived?: string }>;
}) {
  const { section } = await params;
  const r = getResource(section);
  if (!r) return <ComingSoon section={section} />;

  const { q = "", archived } = await searchParams;
  const me = await getCurrentMember();
  if (section === "expenses" && me?.member?.role === "employee") return <MyExpenses />;
  const canEdit = !!me?.member && r.editRoles.includes(me.member.role);
  const showArchived = r.archivable && archived === "1";

  const supabase = await createClient();
  let query = supabase.from(r.table).select(selectFor(r)).order(r.orderBy.column, { ascending: r.orderBy.ascending, nullsFirst: false }).limit(500);
  if (r.archivable) query = query.eq("archived", showArchived);
  // Strip characters that have meaning in the search syntax, so typed text can only ever be text.
  const term = q.replace(/[^\p{L}\p{N}\s@.\-']/gu, "").trim().slice(0, 60);
  if (term) query = query.or(r.search.map((c) => `${c}.ilike."*${term}*"`).join(","));
  const { data, error } = await query;
  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  const cols = r.fields.filter((f) => f.list);
  // Jobs are split into one section per status, busiest first. Kit puts anything unsafe or overdue at the top.
  const today = new Date().toISOString().slice(0, 10);
  const kitAttention = (row: Record<string, unknown>) => row.status !== "in_use" || !row.next_inspection || String(row.next_inspection) < today;
  const groups: [string | null, Record<string, unknown>[]][] = section === "jobs"
    ? JOB_GROUPS.map(([s, label]) => [label, rows.filter((row) => row.status === s)] as [string, Record<string, unknown>[]]).filter(([, g]) => g.length > 0)
    : section === "kit" && !showArchived
    ? ([["Do not use, or inspection overdue", rows.filter(kitAttention)], ["Ready to use", rows.filter((row) => !kitAttention(row))]] as [string, Record<string, unknown>[]][]).filter(([, g]) => g.length > 0)
    : [[null, rows]];
  // Kit rows show their latest certificate (view or email it) in place of a status.
  const kitCerts = new Map<string, Cert>();
  if (section === "kit" && rows.length) {
    const { data: certs } = await supabase.from("plant_certificates").select("id, kit_id, name, size_bytes, content_type, expires_on, created_at")
      .in("kit_id", rows.map((row) => String(row.id))).order("created_at", { ascending: false });
    for (const c of certs ?? []) if (c.kit_id && !kitCerts.has(c.kit_id)) kitCerts.set(c.kit_id, {
      id: c.id, name: c.name, size_bytes: c.size_bytes, content_type: c.content_type, expires_on: c.expires_on,
      added: formatDate(new Date(c.created_at)), expiry: c.expires_on ? formatDate(new Date(`${c.expires_on}T00:00:00`)) : null, overdue: Boolean(c.expires_on && c.expires_on < today),
    });
  }
  const certCell = (row: Record<string, unknown>) => {
    const c = kitCerts.get(String(row.id));
    return c ? <CertificateButton cert={c} canEmail={canEdit} mailAction={certificateMailto} />
      : <Link href={`/kit/${row.id}#certificates`} className="text-xs font-medium text-slate-500 hover:text-brand-600">{canEdit ? "Add certificate" : "No certificate"}</Link>;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{r.title}</h1>
          <p className="text-sm text-slate-500">
            {rows.length} {showArchived ? "archived" : ""} {rows.length === 1 ? r.singular : `${r.singular}s`}
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            {section === "machinery" && (
              <Link href="/hire-returns" className="inline-flex items-center gap-2 rounded-md border border-brand-600 bg-card px-4 py-2.5 text-sm font-semibold text-brand-600 hover:bg-mint">
                <Undo2 className="h-4 w-4" aria-hidden /> Return plant
              </Link>
            )}
            {section === "plant" && !showArchived && (
              <UploadCertificateButton kind="inspection" machines={rows.map((m) => ({ id: String(m.id), name: String(m.name) }))} />
            )}
            {SCAN[section] && !showArchived && (
              <ScanUpload label={SCAN[section] === "receipt" ? "Scan receipt" : SCAN[section] === "hire" ? "Scan hire agreement" : "Scan certificate"} title={`New ${r.singular} from a document`}>
                <AddForm section={section} r={r} />
              </ScanUpload>
            )}
            {IMPORTABLE.includes(section as never) && (
              <Link href={`/import?section=${section}`} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-card px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                <Upload className="h-4 w-4" aria-hidden /> Import
              </Link>
            )}
            <Link href={`/${section}/new`} className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">
              <Plus className="h-4 w-4" aria-hidden /> Add {r.singular}
            </Link>
          </div>
        )}
      </div>

      {section === "expenses" && !showArchived && <PayBackPanel />}

      <form className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-0 flex-1 sm:max-w-sm">
          <span className="sr-only">Search {r.title.toLowerCase()}</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <input name="q" defaultValue={q} placeholder={`Search ${r.title.toLowerCase()}…`} className="w-full rounded-lg border border-slate-300 bg-card py-2.5 pl-9 pr-3 text-base text-slate-900 sm:text-sm" />
        </label>
        {showArchived && <input type="hidden" name="archived" value="1" />}
        {r.archivable && (
          <Link href={showArchived ? `/${section}` : `/${section}?archived=1`} className="text-sm font-medium text-brand-600 hover:text-brand-500">
            {showArchived ? "Show current" : "Show archived"}
          </Link>
        )}
      </form>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Couldn&apos;t load {r.title.toLowerCase()}. Please refresh the page.</p>}

      {rows.length === 0 && !error ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-card p-10 text-center">
          <p className="font-medium text-slate-900">{term ? "Nothing matches your search." : `No ${r.title.toLowerCase()} yet.`}</p>
          {canEdit && !term && (
            <Link href={`/${section}/new`} className="mt-3 inline-block text-sm font-medium text-brand-600 hover:text-brand-500">
              Add your first {r.singular}
            </Link>
          )}
          {canEdit && !term && IMPORTABLE.includes(section as never) && (
            <p className="mt-1 text-sm text-slate-500">
              Already have them in a spreadsheet? <Link href={`/import?section=${section}`} className="font-medium text-brand-600 hover:text-brand-500">Import them</Link>
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map(([heading, group]) => (
            <section key={heading ?? "all"} aria-label={heading ?? undefined}>
              {heading && <h2 className={`mb-2 flex items-center gap-2 text-sm font-semibold ${heading.startsWith("Do not use") ? "text-red-700" : "text-slate-900"}`}>{heading} <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{group.length}</span></h2>}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-card">
          {/* Phones: stacked cards */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {group.map((row) => (
              <li key={String(row.id)}>
                <Link href={`/${section}/${row.id}`} className="block px-4 py-3 hover:bg-slate-50">
                  <p className="font-medium text-slate-900">{display(cols[0], row)}</p>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                    {cols.slice(1).map((f) => (
                      <span key={f.name}>{f.type === "date" && row[f.name] ? <span className="text-slate-400">{f.label}: </span> : null}{display(f, row)}</span>
                    ))}
                  </div>
                </Link>
                {section === "kit" && <div className="px-4 pb-3">{certCell(row)}</div>}
              </li>
            ))}
          </ul>
          {/* Larger screens: table */}
          <table className="hidden w-full text-left text-sm md:table">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                {cols.map((f) => (
                  <th key={f.name} className={`px-4 py-3 font-medium ${f.type === "money" ? "text-right" : ""}`}>
                    {f.label.replace(" (£)", "")}
                  </th>
                ))}
                {section === "kit" && <th className="px-4 py-3 font-medium">Certificate</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {group.map((row) => (
                <tr key={String(row.id)} className="cursor-pointer hover:bg-slate-50">
                  {cols.map((f, i) => (
                    <td key={f.name} className={`px-4 py-3 text-slate-600 ${f.type === "money" ? "whitespace-nowrap text-right font-medium text-slate-900" : f.type === "date" ? "whitespace-nowrap" : ""}`}>
                      <Link href={`/${section}/${row.id}`} tabIndex={i === 0 ? undefined : -1} className={`block ${i === 0 ? "font-medium text-slate-900 hover:text-brand-600" : ""}`}>
                        {display(f, row)}
                      </Link>
                    </td>
                  ))}
                  {section === "kit" && <td className="px-4 py-3">{certCell(row)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function ComingSoon({ section }: { section: string }) {
  const phase = COMING_IN[section];
  if (!phase) notFound();
  const label = NAV.find((n) => n.href === `/${section}`)?.label ?? section;
  return (
    <div className="mx-auto mt-10 max-w-lg rounded-lg border border-slate-200 bg-card p-8 text-center shadow-sm">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-blue-50 text-brand-600">
        <Hammer className="h-6 w-6" aria-hidden />
      </span>
      <h1 className="mt-4 text-xl font-semibold text-slate-900">{label}</h1>
      <p className="mt-2 text-sm text-slate-500">This section is being built and arrives in {phase} of the Worksbridge roadmap.</p>
      <Link href="/dashboard" className="mt-6 inline-block rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-500">
        Back to dashboard
      </Link>
    </div>
  );
}
