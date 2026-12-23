import { RetentionCalculator } from "@/components/tools/RetentionCalculator";
import { ToolCta } from "@/components/tools/ToolCta";

export const metadata = {
  title: "Free retention calculator for construction contracts — Worksbridge",
  description: "Work out how much retention is held back on a construction contract and when each half should be released. Free, no sign-up.",
};

export default function RetentionCalculatorPage() {
  return (
    <>
      <h1>Free retention calculator</h1>
      <p>Work out how much your customer is keeping back as retention, and when you should get it back. Nothing you type here is saved or sent anywhere.</p>
      <RetentionCalculator />
      <h2>How retention usually works</h2>
      <ul>
        <li>The customer keeps back a percentage of each payment, usually 3% to 5%, as security against defects.</li>
        <li>Half is normally released at <strong>practical completion</strong>, and the rest at the end of the <strong>defects (rectification) period</strong>, often 12 months later.</li>
        <li>Your contract sets the actual rate and dates, so always check it.</li>
      </ul>
      <h2>The law is changing</h2>
      <p>The government has said it plans to ban retentions in construction contracts. It isn&apos;t law yet, and retention you&apos;re already owed is still owed. Keep chasing it on the dates in your contract.</p>
      <ToolCta title="Retention on lots of jobs?" text="Worksbridge keeps track of retention on every invoice, tells you when each half is due back, and reminds you to chase it." />
    </>
  );
}
