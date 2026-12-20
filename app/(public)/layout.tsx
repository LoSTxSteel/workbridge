import { SiteFooter, SiteHeader, siteDark } from "@/components/Site";
import { Contours } from "@/components/Contours";

// Prices, guides, calculator and legal pages: a forest band up top, the page on a card that overlaps it.
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-site className={`flex min-h-screen flex-col bg-paper ${(await siteDark()) ? "dark" : ""}`}>
      <SiteHeader />
      <div className="relative h-44 overflow-hidden bg-forest-950 sm:h-56" aria-hidden><Contours className="text-hivis/20" /></div>
      <main className="relative mx-auto -mt-32 w-full max-w-4xl flex-1 px-4 pb-16 sm:-mt-40 sm:px-6">
        <article className="space-y-4 rounded-2xl border border-slate-200 bg-card p-6 text-[15px] leading-7 text-slate-700 shadow-xl shadow-forest-950/10 sm:p-12 [&_h1]:font-display [&_h1]:text-4xl [&_h1]:font-extrabold [&_h1]:leading-tight [&_h1]:text-slate-900 [&_h2]:pt-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-slate-900 [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
