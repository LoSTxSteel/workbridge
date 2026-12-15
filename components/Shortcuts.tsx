"use client";
import Link from "next/link";
import { Pin } from "lucide-react";
import { NAV } from "@/lib/nav";
import type { Role } from "@/lib/supabase/server";
import { usePinMenu } from "./PinMenu";

/** Dashboard row of the pages this person pinned from the menu. */
export function Shortcuts({ role, scope }: { role: Role; scope: string }) {
  const { pins, handlers, menu } = usePinMenu(scope);
  const items = pins.flatMap((h) => NAV.filter((n) => n.href === h && n.roles.includes(role)));

  return (
    <section aria-label="Shortcuts">
      {items.length ? (
        <ul className="flex flex-wrap gap-2">
          {items.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} {...handlers(href, label)} className="no-callout flex items-center gap-2 rounded-full bg-card px-4 py-2.5 text-sm font-semibold text-slate-800 ring-1 ring-slate-200 hover:bg-slate-50">
                <Icon className="h-4 w-4 text-brand-600" aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Pin className="h-4 w-4 shrink-0" aria-hidden />
          Add shortcuts here: right-click any menu item on a computer, or press and hold it on a phone.
        </p>
      )}
      {menu}
    </section>
  );
}
