import Link from "next/link";
import { GUIDE_GROUPS, GUIDES } from "@/lib/guides";

export const metadata = {
  title: "Guides: how to use Worksbridge",
  description: "Step-by-step guides to jobs, plant hire, vehicles, tickets, CIS, quotes and invoices, reports and security in Worksbridge.",
};

export default function GuidesPage() {
  return (
    <>
      <h1>Guides</h1>
      <p>Everything Worksbridge does, explained step by step. Can&apos;t find what you need? Click Help in the corner or email <a href="mailto:support@worksbridge.co.uk" className="font-medium text-brand-600 underline">support@worksbridge.co.uk</a>.</p>
      <p><Link href="/cis-calculator" className="font-semibold text-brand-600 underline">Try the free CIS calculator</Link></p>
      {GUIDE_GROUPS.map((group) => (
        <section key={group} className="pt-2">
          <h2>{group}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {GUIDES.filter((g) => g.group === group).map((g) => (
              <Link key={g.slug} href={`/guides/${g.slug}`} className="block rounded-xl border border-slate-200 p-4 no-underline hover:border-brand-600 hover:bg-slate-50">
                <span className="block font-semibold text-slate-900">{g.title}</span>
                <span className="mt-1 block text-sm leading-6 text-slate-600">{g.summary}</span>
                {g.plan && <span className="mt-2 inline-block rounded-full bg-mint px-2 py-0.5 text-xs font-medium text-brand-600">{g.plan}</span>}
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
