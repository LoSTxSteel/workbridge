// Reads the useful bits out of a scanned hire agreement or kit inspection certificate (text from a PDF or a photo).
// Pure so it can be checked against samples. What it finds fills the Add form; the form's own checks still apply.

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/** Every date in a piece of text, as YYYY-MM-DD, in the order found. UK order (day first). */
export function datesIn(text: string): string[] {
  const out: string[] = [];
  const ok = (y: number, m: number, d: number) => {
    if (y < 100) y += 2000;
    if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return;
    out.push(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  };
  const re = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})\b|\b(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})\.?,?\s+(\d{4})\b/gi;
  for (const m of text.matchAll(re)) {
    if (m[1]) ok(+m[3], +m[2], +m[1]);
    else { const mon = MONTHS[m[5].slice(0, 3).toLowerCase()]; if (mon) ok(+m[6], mon, +m[4]); }
  }
  return out;
}

/** The first date on a line that matches `label`, or on the line after it (forms often put the value underneath). */
function dateAfter(text: string, label: RegExp): string | undefined {
  const lines = text.split(/\n+/);
  for (let i = 0; i < lines.length; i++) {
    if (!label.test(lines[i])) continue;
    const here = datesIn(lines[i].replace(/^.*?(?=\d)/, ""));
    if (here.length) return here[0];
    const next = lines[i + 1] ? datesIn(lines[i + 1]) : [];
    if (next.length) return next[0];
  }
  return undefined;
}

const firstMatch = (text: string, re: RegExp) => text.match(re)?.[1]?.trim();
const tidy = (s: string) => s.replace(/\s+/g, " ").replace(/^[\s:.,-]+|[\s:.,-]+$/g, "").slice(0, 80);

// ---------- Plant hire ----------

const HIRE_FIRMS: [RegExp, string][] = [
  [/speedy/i, "Speedy Hire"], [/\bhss\b/i, "HSS Hire"], [/gap\s*(group|hire)?\b/i, "GAP Group"], [/sunbelt|a-?plant/i, "Sunbelt Rentals"],
  [/brandon/i, "Brandon Hire Station"], [/flannery/i, "Flannery Plant Hire"], [/\bvp\s*(plc|groundforce)|groundforce/i, "Vp"], [/selwood/i, "Selwood"],
  [/ainscough/i, "Ainscough"], [/\bmts\b/i, "MTS"], [/jewson/i, "Jewson Tool Hire"], [/kennedy/i, "Kennedy Hire"], [/lynch/i, "Lynch Plant Hire"],
  [/hewden/i, "Hewden"], [/nationwide platforms/i, "Nationwide Platforms"], [/\bgen-?hire|generator hire/i, "Generator hire"],
];
const MACHINE = /(\d+(\.\d+)?\s*(t|ton|tonne)\b.*|excavator|digger|mini digger|dumper|roller|breaker|telehandler|forklift|mixer|generator|compressor|bowser|plate compactor|wacker|cut-?off saw|disc cutter|scissor lift|cherry picker|mewp|boom lift|tower light|pump|skid steer|bobcat)/i;

export type HireGuess = { machine?: string; supplier?: string; reference?: string; start_date?: string; expected_return?: string; rate?: string; rate_period?: "day" | "week" };

export function readHire(text: string): HireGuess {
  const out: HireGuess = {};
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  out.supplier = HIRE_FIRMS.find(([re]) => re.test(text))?.[1] ?? (lines[0] ? tidy(lines[0]) : undefined);
  const machineLine = lines.find((l) => MACHINE.test(l) && !/terms|conditions|insurance|damage waiver/i.test(l));
  if (machineLine) out.machine = tidy(machineLine.replace(/^(description|item|equipment|plant)\s*[:.-]?\s*/i, "").replace(/£\s?\d[\d,.]*.*$/, ""));
  out.reference = firstMatch(text, /(?:contract|hire|order|agreement|docket|ref(?:erence)?)\s*(?:no\.?|number|#)?\s*[:.]?\s*((?=[A-Z0-9/-]*\d)[A-Z0-9][A-Z0-9/-]{3,20})/i); // must hold a digit, so "Contract" isn't taken
  out.start_date = dateAfter(text, /on\s*hire|hire\s*(start|date|from)|start\s*date|delivery\s*date|date\s*out/i);
  out.expected_return = dateAfter(text, /off\s*hire|return|end\s*date|hire\s*(to|until|end)|due\s*back|date\s*in/i);
  if (!out.start_date) {
    const all = datesIn(text);
    out.start_date = all[0];
    if (!out.expected_return && all[1] && all[1] > all[0]) out.expected_return = all[1];
  }
  if (out.expected_return && out.start_date && out.expected_return < out.start_date) delete out.expected_return;
  const rate = text.match(/£\s?(\d{1,6}(?:[.,]\d{2})?)\s*(?:\+\s*vat\s*)?(?:per|\/|a)\s*(week|wk|day)\b/i)
    ?? text.match(/(week(?:ly)?|daily|day)\s*(?:rate|hire)?\s*[:.]?\s*£\s?(\d{1,6}(?:[.,]\d{2})?)/i);
  if (rate) {
    const [amount, period] = /^\d/.test(rate[1]) ? [rate[1], rate[2]] : [rate[2], rate[1]];
    out.rate = Number(amount.replace(",", ".")).toFixed(2);
    out.rate_period = /^(week|wk)/i.test(period) ? "week" : "day";
  }
  return out;
}

// ---------- Kit inspection certificates ----------

const KIT_KINDS: [RegExp, string][] = [
  [/fall\s*arrest|self[-\s]?retract|\bsrl\b|inertia\s*reel|\bblock\b/i, "Fall arrest block"],
  [/lanyard/i, "Lanyard"],
  [/harness/i, "Harness"],
  [/chain|sling|strop|webbing/i, "Lifting chains or slings"],
  [/shackle|eyebolt|hook|clamp|spreader|lifting\s*(beam|accessor)/i, "Lifting accessory"],
  [/ladder|step/i, "Ladder or steps"],
  [/tower|podium/i, "Scaffold tower"],
];

export type KitGuess = { name?: string; kind?: string; serial_number?: string; inspected_on?: string; next_inspection?: string; status?: "in_use" | "quarantined"; inspected_by?: string };

export function readKit(text: string): KitGuess {
  const out: KitGuess = {};
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const kind = KIT_KINDS.find(([re]) => re.test(text));
  if (kind) {
    out.kind = kind[1];
    const line = lines.find((l) => kind[0].test(l) && !/inspect|certificate|report|regulation/i.test(l));
    if (line) out.name = tidy(line.replace(/^(description|item|equipment|type)\s*[:.-]?\s*/i, ""));
  }
  out.serial_number = firstMatch(text, /(?:serial|s\/n|id|identification|item)\s*(?:no\.?|number|#)?\s*[:.]?\s*((?=[A-Z0-9/-]*\d)[A-Z0-9][A-Z0-9/-]{2,24})/i);
  out.inspected_on = dateAfter(text, /date\s*of\s*(thorough\s*)?(exam|inspection)|inspection\s*date|inspected\s*on|examined\s*on/i);
  out.next_inspection = dateAfter(text, /next\s*(thorough\s*)?(exam|inspection|test)|re-?inspect|due\s*date|expiry|expires/i);
  if (/\b(fail(ed)?|unsafe|not\s*safe|reject(ed)?|withdraw(n)?|quarantine|defective)\b/i.test(text)) out.status = "quarantined";
  else if (/\b(pass(ed)?|safe\s*to\s*use|fit\s*for\s*(use|purpose)|satisfactory|serviceable)\b/i.test(text)) out.status = "in_use";
  const by = firstMatch(text, /(?:inspected|examined)\s*by\s*[:.]?\s*([^\n]{3,60})/i) ?? firstMatch(text, /competent\s*person\s*[:.]?\s*([^\n]{3,60})/i);
  if (by) out.inspected_by = tidy(by);
  return out;
}
