import Link from "next/link";
import { Logo } from "@/components/AppShell";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="mb-6 flex items-center gap-3">
          <Logo />
          <span className="text-xl font-bold tracking-wide text-slate-900">WORKBRIDGE</span>
        </Link>
        <article className="space-y-4 rounded-2xl border border-slate-200 bg-card p-6 text-sm leading-6 text-slate-700 shadow-sm sm:p-8 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:text-slate-900 [&_h2]:pt-2 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-slate-900 [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </article>
      </div>
    </div>
  );
}
