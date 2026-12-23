import { ReverseChargeChecker } from "@/components/tools/ReverseChargeChecker";
import { ToolCta } from "@/components/tools/ToolCta";

export const metadata = {
  title: "Free VAT domestic reverse charge checker for construction — Worksbridge",
  description: "Answer up to five questions to see whether your construction invoice should use the VAT domestic reverse charge, and the wording to put on it. Free, no sign-up.",
};

export default function ReverseChargeCheckerPage() {
  return (
    <>
      <h1>VAT reverse charge checker</h1>
      <p>Since March 2021, most construction work between VAT-registered businesses under CIS uses the domestic reverse charge: your customer pays the VAT to HMRC instead of you. Answer the questions to check an invoice.</p>
      <ReverseChargeChecker />
      <h2>When the reverse charge applies</h2>
      <ul>
        <li>You and your customer are both VAT registered.</li>
        <li>The payment is reported under the Construction Industry Scheme (CIS).</li>
        <li>The work is standard or reduced-rated for VAT.</li>
        <li>Your customer isn&apos;t an end user or intermediary who has told you so.</li>
      </ul>
      <p>This checker is a guide, not tax advice. HMRC&apos;s guidance on the VAT domestic reverse charge for building and construction services has the full rules.</p>
      <ToolCta title="Get it right on every invoice" text="Worksbridge invoices handle the reverse charge, CIS deductions and retention for you, with the right wording printed on the PDF." />
    </>
  );
}
