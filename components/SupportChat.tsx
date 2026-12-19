import { Mail } from "lucide-react";
import { LEGAL } from "@/lib/legal";

/** Help button: opens an email to support. No third-party chat, so nothing loads or tracks until someone writes to us. */
export function SupportChat() {
  return (
    <a
      href={`mailto:${LEGAL.email}?subject=${encodeURIComponent("Worksbridge help")}`}
      aria-label={`Help: email ${LEGAL.email}`}
      className="help-button fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 rounded-full bg-slate-900 p-3 text-sm font-semibold text-card shadow-lg hover:opacity-90 sm:px-4"
    >
      {/* Phones: just the round icon, so it covers less of the page. */}
      <Mail className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden /><span className="hidden sm:inline">Help</span>
    </a>
  );
}
