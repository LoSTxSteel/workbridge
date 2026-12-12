import Link from "next/link";
import { CalendarClock, FileText, HardHat, Landmark, Tractor, Upload } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/Site";
import { PLANS, TRIAL_DAYS } from "@/lib/plans";

export const metadata = {
  title: "Workbridge: run your groundworks business from one place",
  description: "Jobs, quotes and invoices, plant hire, vehicles, staff tickets and CIS for UK groundworks and trade businesses. 14-day free trial.",
};

// What a real Monday looks like in Workbridge: the hero shows the product's job, not a slogan.
const WEEK = [
  { when: "Today", what: "8T excavator due back to Plant Hire Ltd", where: "Oak Lane driveway", tone: "bg-hivis" },
  { when: "Wed", what: "Sam Taylor's CPCS A59 card expires", where: "Book the renewal course", tone: "bg-red-500" },
  { when: "Fri", what: "Invoice INV-0042 overdue, £4,820", where: "Acme Developments", tone: "bg-red-500" },
  { when: "19th", what: "CIS return due: 3 subcontractors, £1,940 held back", where: "Figures ready", tone: "bg-brand-500" },
  { when: "Next week", what: "Transit AB12 CDE MOT", where: "Vehicles", tone: "bg-slate-400" },
];

const FEATURES = [
  { icon: HardHat, title: "Your team and their tickets", body: "CSCS, CPCS, NPORS and first aid on each person, with a warning before anything expires. Staff log in and see only their jobs." },
  { icon: Tractor, title: "Plant hire and vans", body: "Know what's on hire, what it's costing per day and when it's due back. MOT, insurance and tax dates for every vehicle." },
  { icon: FileText, title: "Quotes, invoices and job profit", body: "Turn a quote into a job and an invoice. See what each job has cost against what it's worth, before it's too late." },
  { icon: Landmark, title: "CIS and reverse charge, done right", body: "Workbridge works out what to hold back from each subcontractor and adds up your monthly return. Reverse charge VAT on invoices with one tick." },
  { icon: CalendarClock, title: "Nothing slips", body: "Insurance renewals, inspections, overdue invoices and returns in one list, with reminders before they're due." },
  { icon: Upload, title: "Bring your data with you", body: "Paste from Excel or upload exports from Sage, Xero or QuickBooks. You see a preview before anything is saved." },
];

export default function HomePage() {
  return (
    <div className="bg-slate-100">
      <SiteHeader />
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.1fr_1fr] md:py-20">
          <div>
            <h1 className="max-w-[16ch] text-4xl font-semibold leading-[1.08] text-slate-900 sm:text-5xl">Run your groundworks business from one place</h1>
            <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-slate-600">
              Jobs, plant hire, staff tickets, invoices and CIS, without the spreadsheets and the paper diary. Built for UK groundworkers and trades.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/signup" className="rounded-md bg-brand-600 px-5 py-3 font-semibold text-white hover:bg-brand-500">Start your {TRIAL_DAYS}-day free trial</Link>
              <Link href="/pricing" className="rounded-md px-4 py-3 font-semibold text-slate-700 hover:bg-white">See prices</Link>
            </div>
            <p className="mt-3 text-sm text-slate-500">No card needed. From £{PLANS.starter.monthly} a month after that.</p>
          </div>

          <figure className="overflow-hidden rounded-xl border border-slate-200 bg-card shadow-[0_1px_0_#0000000d,0_12px_32px_-12px_#151b2233]">
            <figcaption className="flex items-center justify-between border-b border-slate-200 bg-navy-900 px-5 py-3 text-sm text-white">
              <span className="font-semibold">This week</span>
              <span className="text-[#b8c1cc]">What Workbridge flags for you</span>
            </figcaption>
            <ul className="divide-y divide-slate-100">
              {WEEK.map((w) => (
                <li key={w.what} className="flex items-start gap-4 px-5 py-3.5">
                  <span className="w-16 shrink-0 pt-0.5 text-sm font-medium text-slate-500">{w.when}</span>
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${w.tone}`} aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-[15px] font-medium text-slate-900">{w.what}</span>
                    <span className="block text-sm text-slate-500">{w.where}</span>
                  </span>
                </li>
              ))}
            </ul>
          </figure>
        </section>

        <section className="border-y border-slate-200 bg-card">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 className="max-w-[30ch] text-3xl font-semibold text-slate-900">Everything a small contractor keeps in their head, written down</h2>
            <div className="mt-10 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <div key={title}>
                  <Icon className="h-6 w-6 text-brand-600" aria-hidden />
                  <h3 className="mt-3 text-lg font-semibold text-slate-900">{title}</h3>
                  <p className="mt-1.5 leading-relaxed text-slate-600">{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-semibold text-slate-900">Up and running in an afternoon</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              ["Sign up", "Tell us your business name. We check every new account before it goes live, to keep out fake businesses."],
              ["Bring your lists across", "Paste your customers, staff, vans and plant from Excel, or upload an export from your accounts software."],
              ["Invite your team", "Each person gets an email, picks their own password and sees only what you allow."],
            ].map(([t, d], i) => (
              <li key={t} className="border-t-2 border-navy-900 pt-4">
                <span className="text-sm font-semibold text-slate-500">Step {i + 1}</span>
                <h3 className="mt-1 text-lg font-semibold text-slate-900">{t}</h3>
                <p className="mt-1.5 leading-relaxed text-slate-600">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-navy-900">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-6 px-4 py-14 sm:px-6">
            <div className="flex-1">
              <h2 className="text-2xl font-semibold text-white sm:text-3xl">Try it on your next job</h2>
              <p className="mt-2 text-[#b8c1cc]">{TRIAL_DAYS} days free with everything included. Your records are private to your business and protected by two-step login.</p>
            </div>
            <Link href="/signup" className="rounded-md bg-hivis px-6 py-3 font-semibold text-navy-900 hover:brightness-95">Start free trial</Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
