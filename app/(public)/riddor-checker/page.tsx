import { RiddorChecker } from "@/components/tools/RiddorChecker";
import { ToolCta } from "@/components/tools/ToolCta";

export const metadata = {
  title: "Free RIDDOR deadline checker: when to report an accident to the HSE — Worksbridge",
  description: "Check whether a workplace accident must be reported to the HSE under RIDDOR, and the deadline. 10 days for specified injuries, 15 days for over-7-day injuries. Free.",
};

export default function RiddorCheckerPage() {
  return (
    <>
      <h1>RIDDOR deadline checker</h1>
      <p>Find out whether an accident must be reported to the Health and Safety Executive (HSE), and by when. Nothing you type here is saved or sent anywhere.</p>
      <RiddorChecker />
      <h2>The deadlines</h2>
      <ul>
        <li><strong>Deaths, specified injuries and dangerous occurrences:</strong> report straight away, and within 10 days.</li>
        <li><strong>A worker off work or on light duties for more than 7 days</strong> (not counting the day of the accident): report within 15 days of the accident.</li>
        <li><strong>A member of the public taken straight to hospital</strong> for treatment: report within 10 days.</li>
      </ul>
      <p>Keep a record of every accident in your accident book, even when it isn&apos;t reportable. This checker is a guide; the HSE&apos;s own guidance has the full list of specified injuries and dangerous occurrences.</p>
      <ToolCta title="Keep your accident book on your phone" text="Worksbridge has a digital accident book. Your team reports from site, you get the RIDDOR deadline on your dashboard, and RAMS and toolbox talks are signed on their phones." />
    </>
  );
}
