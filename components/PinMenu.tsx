"use client";
import { useRef, useState } from "react";
import { Pin, PinOff } from "lucide-react";
import { usePins } from "@/lib/pins";

type Open = { href: string; label: string; x: number; y: number };

/** Right-click (computer) or press and hold (phone) a menu item to pin or unpin it as a shortcut. */
/** scope: "<user id>:<business id>", so pins belong to one person in one firm. */
export function usePinMenu(scope: string) {
  const { pins, toggle } = usePins(scope);
  const [open, setOpen] = useState<Open | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);

  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const handlers = (href: string, label: string) => ({
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      setOpen({ href, label, x: e.clientX, y: e.clientY });
    },
    onTouchStart: (e: React.TouchEvent) => {
      held.current = false;
      const t = e.touches[0];
      timer.current = setTimeout(() => {
        held.current = true;
        setOpen({ href, label, x: t.clientX, y: t.clientY });
      }, 550);
    },
    onTouchEnd: stop,
    onTouchMove: stop,
    onClick: (e: React.MouseEvent) => {
      if (held.current) e.preventDefault(); // a long press opens the menu, not the page
      held.current = false;
    },
  });

  const menu = open && (
    <div className="fixed inset-0 z-50" onContextMenu={(e) => e.preventDefault()}>
      <button aria-label="Close" className="absolute inset-0 cursor-default" onClick={() => setOpen(null)} />
      <div
        role="menu"
        className="absolute w-60 rounded-lg border border-slate-200 bg-card p-1.5 shadow-lg"
        style={{ left: Math.max(8, Math.min(open.x, window.innerWidth - 248)), top: Math.max(8, Math.min(open.y, window.innerHeight - 64)) }}
      >
        <button
          role="menuitem"
          autoFocus
          onClick={() => {
            toggle(open.href);
            setOpen(null);
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-slate-800 hover:bg-slate-100"
        >
          {pins.includes(open.href) ? <PinOff className="h-4 w-4" aria-hidden /> : <Pin className="h-4 w-4" aria-hidden />}
          {pins.includes(open.href) ? `Remove ${open.label} from shortcuts` : `Add ${open.label} to shortcuts`}
        </button>
      </div>
    </div>
  );

  return { pins, toggle, handlers, menu };
}
