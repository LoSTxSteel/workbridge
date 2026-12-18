"use client";

import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";

// Crisp support chat. The website ID is public (it's in every visitor's browser anyway).
const CRISP_WEBSITE_ID = "eb60aa71-b5bb-4692-8ac8-7530239a0753";

type CrispWindow = Window & { $crisp?: unknown[][]; CRISP_WEBSITE_ID?: string };

/**
 * A "Help" button. The chat (and its cookies) only loads once someone clicks it,
 * so nobody gets chat cookies without asking for help, and pages stay light on older phones.
 */
export function SupportChat() {
  const [loaded, setLoaded] = useState(false);
  function open() {
    const w = window as CrispWindow;
    w.$crisp ??= [];
    w.CRISP_WEBSITE_ID = CRISP_WEBSITE_ID;
    w.$crisp.push(["do", "chat:open"]); // runs as soon as Crisp has loaded
    if (!document.querySelector('script[src="https://client.crisp.chat/l.js"]')) {
      const s = document.createElement("script");
      s.src = "https://client.crisp.chat/l.js";
      s.async = true;
      document.head.appendChild(s);
    }
    setLoaded(true); // Crisp shows its own bubble from now on
  }
  if (loaded) return null;
  return (
    <button
      onClick={open}
      aria-label="Help"
      className="help-button fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 rounded-full bg-slate-900 p-3 text-sm font-semibold text-card shadow-lg hover:opacity-90 sm:px-4"
    >
      {/* Phones: just the round icon, so it covers less of the page. */}
      <MessageCircle className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden /><span className="hidden sm:inline">Help</span>
    </button>
  );
}

/** Tells Crisp who's chatting, so support doesn't have to ask. Only used on logged-in pages. */
export function SupportChatUser({ email, name, company }: { email: string; name: string; company: string }) {
  useEffect(() => {
    const w = window as CrispWindow;
    w.$crisp ??= [];
    if (email) w.$crisp.push(["set", "user:email", [email]]);
    if (name) w.$crisp.push(["set", "user:nickname", [name]]);
    if (company) w.$crisp.push(["set", "user:company", [company]]);
  }, [email, name, company]);
  return null;
}
