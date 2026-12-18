import { formatDate, formatMoney } from "@/lib/dates";
import type { Field } from "@/lib/resources";
import { Badge, type Tone } from "@/components/ui";

const STATUS_TONE: Record<string, Tone> = {
  planned: "blue", in_progress: "green", on_hold: "amber", completed: "grey", cancelled: "grey",
  paid: "green", unpaid: "amber", in: "green", out: "grey", left: "grey",
};

/** Date-only strings ("2026-12-10") read as local dates, not UTC midnight. */
export const toDate = (v: string) => new Date(`${v.slice(0, 10)}T00:00:00`);

export function display(f: Field, row: Record<string, unknown>) {
  const v = row[f.name];
  if (f.type === "ref") {
    const linked = row[`${f.name}_ref`] as Record<string, string> | null;
    return linked ? Object.values(linked)[0] : "—";
  }
  if (v === null || v === undefined || v === "") return "—";
  if (f.type === "money") return formatMoney(Number(v));
  if (f.type === "date") return formatDate(toDate(String(v)));
  if (f.type === "select") {
    const label = f.options?.find((o) => o.value === String(v))?.label ?? String(v);
    const short = label.split(" — ")[0].replace(/\s*\(.*\)$/, ""); // lists show "Recorded", the form keeps the explanation
    return STATUS_TONE[String(v)] ? <Badge tone={STATUS_TONE[String(v)]}>{short}</Badge> : short;
  }
  return String(v);
}
