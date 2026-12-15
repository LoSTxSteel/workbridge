"use client";
import { useEffect, useState } from "react";

// Shortcuts a person pins from the menu (right-click on a computer, press and hold on a phone).
// Saved per person AND per firm, so a shared computer or the demo never shows another firm's or person's pins.
// shortcut: kept in this browser only (localStorage); move to a user_settings table if people want them on every device.
export const pinKey = (scope: string) => `wb_pins:${scope}`;
const EVENT = "wb-pins";
export const MAX_TABS = 4; // the phone tab bar has room for 4 plus "More"

export const togglePin = (pins: string[], href: string) => (pins.includes(href) ? pins.filter((p) => p !== href) : [...pins, href]);

/** Phone tab bar: pinned pages first, then the usual defaults, no repeats, only pages this person can open. */
export function tabsFor<T extends { href: string }>(items: T[], pins: string[], defaults: string[]): T[] {
  const order = [...pins, ...defaults.filter((d) => !pins.includes(d))];
  return order.flatMap((h) => items.filter((n) => n.href === h)).slice(0, MAX_TABS);
}

function read(scope: string): string[] {
  if (!scope) return [];
  try {
    localStorage.removeItem("wb_pins"); // the first version shared one list for everyone on the browser
    const v = JSON.parse(localStorage.getItem(pinKey(scope)) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.startsWith("/")) : [];
  } catch {
    return [];
  }
}

export function usePins(scope: string) {
  const [pins, setPins] = useState<string[]>([]);
  useEffect(() => {
    const sync = () => setPins(read(scope));
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync); // other tabs
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [scope]);
  const toggle = (href: string) => {
    if (!scope) return;
    const next = togglePin(read(scope), href);
    try {
      localStorage.setItem(pinKey(scope), JSON.stringify(next));
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  };
  return { pins, toggle };
}
