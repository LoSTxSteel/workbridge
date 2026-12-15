import Link from "next/link";
import { notFound } from "next/navigation";
import { GUIDES, guide } from "@/lib/guides";

export const dynamicParams = false; // only the guides that exist
export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const g = guide((await params).slug);
  return g ? { title: `${g.title}: Worksbridge guide`, description: g.summary } : {};
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const g = guide((await params).slug);
  if (!g) notFound();
  const i = GUIDES.indexOf(g);
  const next = GUIDES[i + 1];

  return (
    <>
      <p className="text-sm"><Link href="/guides" className="font-medium text-brand-600 underline">All guides</Link> · {g.group}</p>
      <h1>{g.title}</h1>
      <p className="text-lg text-slate-600">{g.summary}</p>
      {g.plan && <p className="inline-block rounded-full bg-mint px-3 py-1 text-sm font-medium text-brand-600">Included on the {g.plan}</p>}
      {g.sections.map((s) => (
        <section key={s.heading}>
          <h2>{s.heading}</h2>
          {s.text?.map((t) => <p key={t} className="mt-2">{t}</p>)}
          {s.steps && <ol className="mt-2 list-decimal space-y-1 pl-5">{s.steps.map((t) => <li key={t}>{t}</li>)}</ol>}
          {s.points && <ul className="mt-2 space-y-1">{s.points.map((t) => <li key={t}>{t}</li>)}</ul>}
        </section>
      ))}
      {g.slug === "cis" && <p className="mt-6"><Link href="/cis-calculator" className="font-semibold text-brand-600 underline">Open the free CIS calculator</Link></p>}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
        {next ? <Link href={`/guides/${next.slug}`} className="font-semibold text-brand-600 underline">Next: {next.title}</Link> : <span />}
        <Link href="/signup" className="rounded-full bg-brand-600 px-5 py-2.5 font-semibold text-white no-underline hover:bg-brand-500">Start your free trial</Link>
      </div>
    </>
  );
}
