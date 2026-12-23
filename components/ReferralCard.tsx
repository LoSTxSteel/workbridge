"use client";

import { useState } from "react";
import { Copy, Gift } from "lucide-react";

/** "Give a month, get a month": the firm's sign-up link, with a copy button and how many firms it has brought in. */
export function ReferralCard({ link, joined, rewarded }: { link: string; joined: number; rewarded: number }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* the link is on screen to copy by hand */ }
  };
  const share = `I use Worksbridge for jobs, invoices and CIS. Sign up with my link and we both get a month off: ${link}`;
  return (
    <section className="rounded-lg border-2 border-brand-600 bg-mint p-5">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold text-slate-900"><Gift className="h-5 w-5 text-brand-600" aria-hidden />Give a month, get a month</h2>
      <p className="mt-1 text-sm text-slate-700">Know another trade firm? Send them your link. When they subscribe after their free trial, you both get a month&apos;s subscription off.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <input readOnly value={link} aria-label="Your referral link" onFocus={(e) => e.target.select()} className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-sm text-slate-900" />
        <button type="button" onClick={copy} className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500"><Copy className="h-4 w-4" aria-hidden />{copied ? "Copied" : "Copy link"}</button>
        <a href={`https://wa.me/?text=${encodeURIComponent(share)}`} target="_blank" rel="noopener" className="rounded-md border border-slate-300 bg-card px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Share on WhatsApp</a>
      </div>
      <p className="mt-3 text-sm text-slate-600">{joined === 0 ? "No firms have joined with your link yet." : `${joined} firm${joined === 1 ? " has" : "s have"} joined with your link. ${rewarded} month${rewarded === 1 ? "" : "s"} earned.`}</p>
    </section>
  );
}
