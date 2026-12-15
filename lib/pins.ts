"use client";
import { useEffect, useState } from "react";

// Shortcuts a person pins from the menu (right-click on a computer, press and hold on a phone).
// shortcut: kept in this browser only (localStorage); move to a user_settings table if people want them on every device.
const KEY = "wb_pins";
const EVENT = "wb-pins";
export const MAX_TABS = 4; // the phone tab bar has room for 4 plus "More"

export const togglePin = (pins: string[], href: string) => (pins.includes(href) ? pins.filter((p) => p !== href) : [...pins, href]);

/** Phone tab bar: pinned pages first, then the usual defaults, no repeats, only pages this person can open. */
export function tabsFor<T extends { href: string }>(items: T[], pins: string[], defaults: string[]): T[] {
  const order = [...pins, ...defaults.filter((d) => !pins.includes(d))];
  return order.flatMap((h) => items.filter((n) => n.href === h)).slice(0, MAX_TABS);
}

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.startsWith("/")) : [];
  } catch {
    return [];
  }
}

export function usePins() {
  const [pins, setPins] = useState<string[]>([]);
  useEffect(() => {
    const sync = () => setPins(read());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync); // other tabs
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const toggle = (href: string) => {
    const next = togglePin(read(), href);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  };
  return { pins, toggle };
}
