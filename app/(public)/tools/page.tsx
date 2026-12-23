import Link from "next/link";

export const metadata = {
  title: "Free tools for construction firms: CIS, retention, VAT reverse charge, RIDDOR — Worksbridge",
  description: "Free calculators and checkers for UK groundworks, civils and building firms. CIS deductions, retention, the VAT domestic reverse charge and RIDDOR deadlines. No sign-up.",
};

const TOOLS = [
  { href: "/cis-calculator", title: "CIS calculator", text: "Work out a subcontractor's CIS deduction at 0%, 20% or 30%, with materials taken off, and which return it goes on." },
  { href: "/retention-calculator", title: "Retention calculator", text: "How much retention is held back, and when each half should come back to you." },
  { href: "/reverse-charge-checker", title: "VAT reverse charge checker", text: "Answer up to five questions to see whether an invoice should use the construction reverse charge." },
  { href: "/riddor-checker", title: "RIDDOR deadline checker", text: "Find out if an accident must be reported to the HSE, and the date you must report it by." },
];

export default function ToolsPage() {
  return (
    <>
      <h1>Free tools for construction firms</h1>
      <p>Quick answers to the questions that come up every week. Free, with no sign-up, and nothing you type is saved or sent anywhere.</p>
      <ul className="not-prose grid list-none gap-4 pl-0 sm:grid-cols-2">
        {TOOLS.map((t) => (
          <li key={t.href}>
            <Link href={t.href} className="block h-full rounded-lg border border-slate-200 p-5 no-underline hover:border-brand-600 hover:shadow-md">
              <p className="text-lg font-bold text-slate-900">{t.title}</p>
              <p className="mt-1 text-sm text-slate-600">{t.text}</p>
              <p className="mt-3 text-sm font-semibold text-brand-600">Open the {t.title.toLowerCase()} →</p>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-sm text-slate-500">These tools are a guide, not tax or legal advice. Check with your accountant or the official guidance for your situation.</p>
    </>
  );
}
