"use client";

import { useState, useTransition } from "react";
import { ShieldCheck } from "lucide-react";
import { confirmTwoFactor, removeTwoFactor, startTwoFactor } from "@/app/auth/mfa";

const btn = "rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60";

export function TwoFactor({ factorId }: { factorId: string | null }) {
  const [setup, setSetup] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ error?: string } | void>) => start(async () => { setError(""); const r = await fn(); if (r?.error) setError(r.error); });

  if (factorId) {
    return (
      <div className="space-y-3 px-5 pb-5 text-sm">
        <p className="flex items-center gap-2 font-medium text-emerald-700"><ShieldCheck className="h-5 w-5" aria-hidden /> Two-step verification is on.</p>
        <p className="text-slate-600">You&apos;ll be asked for a code from your authenticator app each time you log in.</p>
        <button disabled={pending} onClick={() => confirm("Turn off two-step verification? Your account will only be protected by your password.") && run(() => removeTwoFactor(factorId))} className={`${btn} border border-red-300 text-red-700 hover:bg-red-50`}>Turn off</button>
        {error && <p role="alert" className="text-red-600">{error}</p>}
      </div>
    );
  }

  if (!setup) {
    return (
      <div className="space-y-3 px-5 pb-5 text-sm">
        <p className="text-slate-600">Adds a second step to logging in: a 6-digit code from an app on your phone. Even if someone gets your password, they can&apos;t get in without your phone. Strongly recommended for owners and admins.</p>
        <button disabled={pending} onClick={() => run(async () => { const r = await startTwoFactor(); if ("error" in r) return r; setSetup(r); })} className={`${btn} bg-brand-600 text-white hover:bg-brand-500`}>Turn on two-step verification</button>
        {error && <p role="alert" className="text-red-600">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-4 px-5 pb-5 text-sm">
      <ol className="list-decimal space-y-1 pl-5 text-slate-700">
        <li>Install an authenticator app on your phone: <strong>Google Authenticator</strong> or <strong>Microsoft Authenticator</strong> (both free).</li>
        <li>In the app, tap <strong>+</strong> and scan this code.</li>
        <li>Type the 6-digit code the app shows.</li>
      </ol>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qr} alt="QR code to scan with your authenticator app" width={180} height={180} className="rounded-lg bg-white p-2" />
      <p className="text-xs text-slate-500">Can&apos;t scan? Enter this key in the app instead: <code className="select-all break-all rounded bg-slate-100 px-1 text-slate-900">{setup.secret}</code></p>
      <form onSubmit={(e) => { e.preventDefault(); run(() => confirmTwoFactor(setup.factorId, code)); }} className="flex flex-wrap items-end gap-2">
        <label className="text-sm font-medium text-slate-700">6-digit code
          <input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="mt-1 block w-32 rounded-lg border border-slate-300 bg-card px-3 py-2 text-base tracking-widest text-slate-900" />
        </label>
        <button disabled={pending} className={`${btn} bg-brand-600 text-white hover:bg-brand-500`}>Confirm and turn on</button>
      </form>
      {error && <p role="alert" className="text-red-600">{error}</p>}
    </div>
  );
}
