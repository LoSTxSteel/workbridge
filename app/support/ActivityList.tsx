import Link from "next/link";
import { CreditCard, LogIn, MessageSquare, PauseCircle, ShieldAlert, Sparkles, UserCog, Wrench } from "lucide-react";
import { fmtWhen, type Activity } from "./data";

// A small icon per kind of event, so the timeline scans at a glance.
function iconFor(a: Activity) {
  const t = a.action.toLowerCase();
  if (a.kind === "note") return [MessageSquare, "bg-amber-50 text-amber-700"] as const;
  if (/refund|payment|plan|subscription|free|days|billing/.test(t)) return [CreditCard, "bg-emerald-50 text-emerald-700"] as const;
  if (/suspend|reject/.test(t)) return [ShieldAlert, "bg-red-50 text-red-700"] as const;
  if (/pause/.test(t)) return [PauseCircle, "bg-slate-100 text-slate-600"] as const;
  if (/created|approved|reactivat/.test(t)) return [Sparkles, "bg-blue-50 text-blue-700"] as const;
  if (/email|password|two-step|login/.test(t)) return [LogIn, "bg-slate-100 text-slate-600"] as const;
  if (/support access/.test(t)) return [UserCog, "bg-slate-100 text-slate-600"] as const;
  return [Wrench, "bg-slate-100 text-slate-600"] as const;
}

/** Timeline: what happened, to which firm, who did it and when. */
export function ActivityList({ items, showFirm = false }: { items: Activity[]; showFirm?: boolean }) {
  if (!items.length) return <p className="px-5 py-8 text-center text-sm text-slate-500">No activity yet.</p>;
  return (
    <ol className="divide-y divide-slate-100">
      {items.map((a, i) => {
        const [Icon, tone] = iconFor(a);
        return (
          <li key={i} className="flex gap-3 px-5 py-3">
            <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${tone}`}><Icon className="h-3.5 w-3.5" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-slate-900">
                <span className="font-medium">{a.action}</span>
                {showFirm && a.business_id && <> · <Link href={`/support/${a.business_id}`} className="text-brand-600 hover:underline">{a.business_name}</Link></>}
              </p>
              {a.detail && <p className={`mt-0.5 whitespace-pre-line text-sm ${a.kind === "note" ? "rounded-md bg-amber-50/60 px-3 py-2 text-slate-800" : "text-slate-600"}`}>{a.detail}</p>}
              <p className="mt-0.5 text-xs text-slate-500">{a.by_name} · {fmtWhen(a.at)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
