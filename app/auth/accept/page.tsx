"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { acceptInvite } from "../actions";

// Invite emails land here with the login details after the "#" (browsers never send that part to a server),
// so this page passes them to the server once to start the session, then moves on to choosing a password.
export default function AcceptInvitePage() {
  const [problem, setProblem] = useState("");
  useEffect(() => {
    const p = new URLSearchParams(window.location.hash.slice(1));
    history.replaceState(null, "", window.location.pathname); // don't leave the tokens in the address bar
    const access = p.get("access_token");
    const refresh = p.get("refresh_token");
    if (!access || !refresh) return setProblem(p.get("error_description") ?? "This link has expired or was already used.");
    acceptInvite(access, refresh).then((r) => r?.error && setProblem(r.error));
  }, []);
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="max-w-sm rounded-2xl border border-slate-200 bg-card p-8 text-center shadow-sm">
        {problem ? (
          <>
            <h1 className="text-lg font-semibold text-slate-900">That link didn&apos;t work</h1>
            <p className="mt-2 text-sm text-slate-600">{problem} Ask your employer to send a new invite.</p>
            <Link href="/employee-login" className="mt-4 inline-block text-sm font-medium text-brand-600">Go to employee login</Link>
          </>
        ) : (
          <p className="text-sm text-slate-600">Setting up your account…</p>
        )}
      </div>
    </div>
  );
}
