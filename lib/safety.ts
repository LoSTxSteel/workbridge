// Health and safety: RIDDOR choices, RAMS and induction templates, and ready-made toolbox talk topics.

export const RIDDOR: Record<string, { label: string; days: number | null }> = {
  unsure: { label: "Not sure yet", days: null },
  no: { label: "No, not reportable", days: null },
  specified: { label: "Yes: specified injury to a worker (e.g. a broken bone, not fingers or toes)", days: 10 },
  over_7_day: { label: "Yes: a worker off or on light duties for more than 7 days", days: 15 },
  public_hospital: { label: "Yes: a member of the public taken to hospital", days: 10 },
  dangerous_occurrence: { label: "Yes: a dangerous occurrence (e.g. a lifting failure or collapse)", days: 10 },
};

/** The HSE deadline (yyyy-mm-dd) for a reportable accident, or null if it isn't reportable. */
export function riddorDue(kind: string, happenedOn: string): string | null {
  const days = RIDDOR[kind]?.days;
  if (!days) return null;
  const d = new Date(`${happenedOn}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type Section = { heading: string; text: string };
export type SafetyKind = "rams" | "induction";

export const SAFETY_KINDS: Record<SafetyKind, { label: string; title: string; sections: Section[] }> = {
  rams: {
    label: "RAMS",
    title: "Risk assessment and method statement",
    sections: [
      { heading: "Scope of work", text: "" },
      { heading: "Hazards and how they are controlled", text: "" },
      { heading: "Sequence of work (method)", text: "" },
      { heading: "PPE required", text: "Hard hat, hi-vis, safety boots, gloves." },
      { heading: "Plant and equipment", text: "" },
      { heading: "Emergency arrangements", text: "First aider:\nFirst aid kit:\nNearest A&E:\nAssembly point:" },
    ],
  },
  induction: {
    label: "Site induction",
    title: "Site induction",
    sections: [
      { heading: "Site rules", text: "Sign in and out every day. No unauthorised access to exclusion zones. Keep walkways clear." },
      { heading: "Welfare", text: "Toilets, drying room and canteen:" },
      { heading: "First aid and emergencies", text: "First aiders:\nFirst aid kit:\nFire points and assembly point:\nNearest A&E:" },
      { heading: "Site hazards", text: "Excavations, moving plant, underground services:" },
      { heading: "Contacts", text: "Site manager:\nPrincipal contractor:" },
    ],
  },
};

/** Ready-made toolbox talks. Short prompts for the person giving the talk, not a full script. */
export const TOOLBOX_TOPICS: { topic: string; notes: string }[] = [
  { topic: "Working in and around excavations", notes: "Never enter an unsupported excavation deeper than you can be trapped in. Check supports and edges at the start of every shift and after rain. Keep spoil, plant and materials back from the edge. Use barriers and a safe way in and out." },
  { topic: "Underground services", notes: "Check service drawings before digging. Scan with a CAT and Genny before and during the dig. Hand dig trial holes near known services. Treat every cable as live. Stop and report any unexpected service." },
  { topic: "Plant and people", notes: "Keep people and plant apart: exclusion zones, banksmen and agreed signals. Never walk behind reversing plant. Make eye contact with the operator. Only trained, authorised people operate plant." },
  { topic: "Manual handling", notes: "Plan the lift: weight, route, where it's going. Use lifting aids or get help. Bend your knees, keep the load close and don't twist. Report any strain early." },
  { topic: "Silica dust", notes: "Cutting concrete, block or kerbs creates harmful dust. Use water suppression or on-tool extraction. Wear the right mask (FFP3) and make sure it's face-fit tested. Never dry sweep." },
  { topic: "Noise and vibration", notes: "Wear hearing protection where signs say so or you have to shout to be heard. Rotate jobs to limit time on breakers and compactors. Report tingling or numb fingers." },
  { topic: "Working at height", notes: "Use edge protection, scaffolds or MEWPs rather than ladders where possible. Check equipment before use. Never overreach. Ladders are for short, light work only." },
  { topic: "PPE", notes: "Hard hat, hi-vis, boots and gloves as a minimum. Eye and hearing protection when the task needs it. Check PPE is in good condition and replace it if damaged." },
  { topic: "Slips, trips and housekeeping", notes: "Keep walkways and access routes clear. Store materials tidily. Clear mud and water from paths. Report and fix hazards straight away." },
  { topic: "Reporting accidents and near misses", notes: "Report every accident and near miss, however small. Use the accident book in Workbridge. Near misses help us stop the next accident." },
];

/** A UK clock time ("2027-06-01", "14:30") as a UTC ISO string, allowing for British Summer Time. Bad input gives "". */
export function londonToUtc(day: string, time: string): string {
  const asUtc = new Date(`${day}T${time}:00Z`);
  if (Number.isNaN(asUtc.getTime())) return "";
  const london = new Date(asUtc.toLocaleString("en-US", { timeZone: "Europe/London" }));
  const utc = new Date(asUtc.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(asUtc.getTime() - (london.getTime() - utc.getTime())).toISOString();
}

export type DocStatus = { state: "missing" | "no_team" | "partial" | "done"; signed: number; total: number };

/** Where a job's RAMS or induction stands: not written, nobody on the job, some still to sign, or everyone signed the current version. */
export function docStatus(team: string[], doc: { id: string; version: number } | undefined, signoffs: { safety_doc_id: string; version: number; employee_id: string }[]): DocStatus {
  if (!doc) return { state: "missing", signed: 0, total: team.length };
  if (team.length === 0) return { state: "no_team", signed: 0, total: 0 };
  const signed = team.filter((e) => signoffs.some((s) => s.safety_doc_id === doc.id && s.version === doc.version && s.employee_id === e)).length;
  return { state: signed === team.length ? "done" : "partial", signed, total: team.length };
}
