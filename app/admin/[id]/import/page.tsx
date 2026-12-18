import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { ImportForm } from "@/app/(app)/import/ImportForm";
import { IMPORTABLE } from "@/lib/importer";
import { RESOURCES, type Resource, type SectionKey } from "@/lib/resources";
import { createClient, getCurrentMember, needsMfa } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

export const metadata = { title: "Import for a firm · Worksbridge support", robots: { index: false } };

/** Support imports a firm's spreadsheet for them. Only while the firm has let support in; the server checks again on every step. */
export default async function SupportImportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ section?: string }> }) {
  const { id } = await params;
  const { section } = await searchParams;
  if (!isUuid(id)) notFound();
  if (!(await getCurrentMember())) redirect("/admin/login");
  if (await needsMfa()) redirect(`/login/verify?next=/admin/${id}/import`);
  const supabase = await createClient();
  const [{ data: detail, error }, { data: allowed }] = await Promise.all([
    supabase.rpc("admin_firm_detail", { bid: id }),
    supabase.rpc("support_can_edit", { bid: id }),
  ]);
  if (error || !detail) notFound();
  const name = (detail as { business: { name: string } }).business.name;
  const chosen = IMPORTABLE.find((s) => s === section) as SectionKey | undefined;
  const r = chosen ? (RESOURCES[chosen] as Resource) : undefined;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 sm:p-8">
      <Link href={chosen ? `/admin/${id}/import` : `/admin/${id}`} className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {chosen ? "Choose something else" : `Back to ${name}`}
      </Link>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Import for {name}{r ? `: ${r.title.toLowerCase()}` : ""}</h1>
        <p className="mt-1 text-sm text-slate-600">Everything goes into {name}&apos;s account and is logged in their support log. Import customers first, then employees, then jobs, so they link up.</p>
      </div>
      {allowed !== true ? (
        <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          {name} hasn&apos;t let support in, or it has run out. Ask the owner to go to Settings → Support access and allow it, then refresh this page.
        </p>
      ) : !chosen || !r ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {IMPORTABLE.map((s) => (
            <Link key={s} href={`/admin/${id}/import?section=${s}`} className="rounded-xl border border-slate-200 bg-card p-4 font-semibold text-slate-900 shadow-sm hover:border-brand-500">
              {RESOURCES[s].title}
            </Link>
          ))}
        </div>
      ) : (
        <>
          <a href={`/import/template/${chosen}`} className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            <Download className="h-4 w-4" aria-hidden /> Download the template
          </a>
          <ImportForm section={chosen} title={r.title} singular={r.singular} supportFor={id} />
        </>
      )}
    </div>
  );
}
