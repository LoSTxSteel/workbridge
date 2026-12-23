// Valuations (applications for payment) against a job's contract sum, with variations.
const r2 = (n: number) => Math.round(n * 100) / 100;

export type Variation = { amount: number; status: string };
export type Valuation = { number: number; contract_done: number; variations_done: number; previous: number };

/** Where a job stands: the contract sum, approved variations, revised total, valued to date and what's left. */
export function valuationSummary(contractSum: number, variations: Variation[], valuations: Valuation[]) {
  const approved = r2(variations.filter((v) => v.status === "approved").reduce((t, v) => t + v.amount, 0));
  const pending = r2(variations.filter((v) => v.status === "pending").reduce((t, v) => t + v.amount, 0));
  const revised = r2(contractSum + approved);
  const last = valuations.reduce<Valuation | null>((a, v) => (!a || v.number > a.number ? v : a), null);
  const toDate = last ? r2(last.contract_done + last.variations_done) : 0;
  return { contractSum: r2(contractSum), approved, pending, revised, toDate, remaining: r2(revised - toDate), nextNumber: (last?.number ?? 0) + 1, previous: toDate };
}

/** Checks a new valuation and works out what to invoice: the increase in gross value since the last one. */
export function nextValuation(s: ReturnType<typeof valuationSummary>, contractDone: number, variationsDone: number): { error: string } | { gross: number; thisValuation: number } {
  if (!Number.isFinite(contractDone) || !Number.isFinite(variationsDone) || contractDone < 0) return { error: "Enter the value of work done to date." };
  if (contractDone > s.contractSum + 0.005 && s.contractSum > 0) return { error: `Contract work done can't be more than the contract sum (£${s.contractSum.toFixed(2)}). Add a variation for extra work.` };
  if (variationsDone > s.approved + 0.005) return { error: `Variations done can't be more than the approved variations (£${s.approved.toFixed(2)}).` };
  const gross = r2(contractDone + variationsDone);
  const thisValuation = r2(gross - s.previous);
  if (thisValuation < 0) return { error: `That's less than the last valuation (£${s.previous.toFixed(2)}). If work was over-valued, use a credit note on that invoice.` };
  if (thisValuation === 0) return { error: "Nothing new to claim since the last valuation." };
  return { gross, thisValuation };
}
