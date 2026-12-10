import Link from "next/link";
import { notFound } from "next/navigation";
import { Hammer } from "lucide-react";
import { COMING_IN, NAV } from "@/lib/nav";

// One page for every section that isn't built yet, so the navigation never hits a dead end.
export default async function ComingSoon({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const phase = COMING_IN[section];
  if (!phase) notFound();
  const label = NAV.find((n) => n.href === `/${section}`)?.label ?? section;

  return (
    <div className="mx-auto mt-10 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-brand-600">
        <Hammer className="h-6 w-6" aria-hidden />
      </span>
      <h1 className="mt-4 text-xl font-semibold text-slate-900">{label}</h1>
      <p className="mt-2 text-sm text-slate-500">This section is being built and arrives in {phase} of the Workbridge roadmap.</p>
      <Link href="/" className="mt-6 inline-block rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-500">
        Back to dashboard
      </Link>
    </div>
  );
}
