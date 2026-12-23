"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";

declare global { interface Window { Trustpilot?: { loadFromElement: (el: HTMLElement, force?: boolean) => void } } }
export const TRUSTPILOT_URL = "https://uk.trustpilot.com/review/worksbridge.co.uk";

/** Trustpilot's free "Review Collector" box. Loads Trustpilot's script, so it's only used inside the app (see the privacy notice). */
export function TrustpilotBox() {
  const ref = useRef<HTMLDivElement>(null);
  const load = () => { if (ref.current) window.Trustpilot?.loadFromElement(ref.current, true); };
  useEffect(load, []); // when coming back to the page, the script is already there
  return (
    <>
      <Script src="https://widget.trustpilot.com/bootstrap/v5/tp.widget.bootstrap.min.js" strategy="lazyOnload" onReady={load} />
      <div ref={ref} className="trustpilot-widget" data-locale="en-GB" data-template-id="56278e9abfbbba0bdcd568bc" data-businessunit-id="6b2be247ae9b32f32eaf5fb5" data-style-height="52px" data-style-width="100%">
        <a href={TRUSTPILOT_URL} target="_blank" rel="noopener">Review us on Trustpilot</a>
      </div>
    </>
  );
}
