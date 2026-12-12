"use client";

import Script from "next/script";
import { useEffect } from "react";

// Crisp support chat. The website ID is public (it's in every visitor's browser anyway).
const CRISP_WEBSITE_ID = "eb60aa71-b5bb-4692-8ac8-7530239a0753";

type CrispWindow = Window & { $crisp?: unknown[][]; CRISP_WEBSITE_ID?: string };

/** Loads the chat bubble on every page. */
export function SupportChat() {
  if (typeof window !== "undefined") {
    const w = window as CrispWindow;
    w.$crisp ??= []; // Crisp reads queued commands from here once it loads
    w.CRISP_WEBSITE_ID = CRISP_WEBSITE_ID;
  }
  return <Script src="https://client.crisp.chat/l.js" strategy="afterInteractive" />;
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
