import Link from "next/link";

/** The box at the bottom of each free tool: what Worksbridge does with it automatically. */
export function ToolCta({ title, text, guide }: { title: string; text: string; guide?: { href: string; label: string } }) {
  return (
    <div className="mt-6 rounded-lg bg-mint p-5">
      <p className="font-semibold text-slate-900">{title}</p>
      <p className="mt-1">{text}</p>
      <p className="mt-3 flex flex-wrap gap-3">
        <Link href="/signup" className="rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white no-underline hover:bg-brand-500">Start your free trial</Link>
        {guide && <Link href={guide.href} className="rounded-md border-2 border-slate-900 px-5 py-2 font-semibold text-slate-900 no-underline hover:bg-slate-100">{guide.label}</Link>}
        <Link href="/tools" className="px-2 py-2.5 font-semibold text-brand-600 no-underline">More free tools</Link>
      </p>
    </div>
  );
}
