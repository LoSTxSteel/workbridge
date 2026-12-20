"use client";

import { useState } from "react";
import { Download } from "lucide-react";

const field = "rounded-lg border border-slate-300 bg-card px-3 py-2 text-base text-slate-900 sm:text-sm";

/** Pick a month and download the pack. */
export function AccountantPack({ defaultMonth }: { defaultMonth: string }) {
  const [month, setMonth] = useState(defaultMonth);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium text-slate-700">
          Month
          <input type="month" required value={month} onChange={(e) => setMonth(e.target.value)} className={`${field} mt-1 block`} />
        </label>
        <a href={`/reports/accountant?month=${month}`} className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-500">
          <Download className="h-4 w-4" aria-hidden />Download accountant pack (Excel)
        </a>
      </div>
      <p className="text-xs text-slate-500">A summary with VAT return guide figures, then sales invoices, payments received, CIS deducted from you, supplier bills, expenses, CIS paid to subcontractors (the tax month ending on the 5th of the next month), staff pay, and who owes what.</p>
    </div>
  );
}
