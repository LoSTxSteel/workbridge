"use client";

import { useEffect } from "react";

// Crisp support chat. The website ID is public (it's in every visitor's browser anyway).
const CRISP_WEBSITE_ID = "eb60aa71-b5bb-4692-8ac8-7530239a0753";

type CrispWindow = Window & { $crisp?: unknown[][]; CRISP_WEBSITE_ID?: string };

/** Loads the chat bubble a few seconds after the page is ready, so it never slows the first view (older phones). */
export function SupportChat() {
  useEffect(() => {
    const w = window as CrispWindow;
    w.$crisp ??= []; // Crisp reads queued commands from here once it loads
    w.CRISP_WEBSITE_ID = CRISP_WEBSITE_ID;
    const t = setTimeout(() => {
      if (document.querySelector('script[src="https://client.crisp.chat/l.js"]')) return;
      const s = document.createElement("script");
      s.src = "https://client.crisp.chat/l.js";
      s.async = true;
      document.head.appendChild(s);
    }, 3000);
    return () => clearTimeout(t);
  }, []);
  return null;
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
