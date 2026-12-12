"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, LogOut, Menu, X } from "lucide-react";
import { NAV } from "@/lib/nav";
import { signOut } from "@/app/auth/actions";
import type { Role } from "@/lib/supabase/server";
import { ThemeToggle } from "./ThemeToggle";

type User = { name: string; role: Role; businessName: string };

export function AppShell({ alertCount, user, children }: { alertCount: number; user: User; children: React.ReactNode }) {
  const initials = user.name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]); // close the mobile menu after navigating

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const items = NAV.filter((n) => n.roles.includes(user.role));
  const groups = [...new Set(items.map((n) => n.group))];
  const sidebar = (
    <nav className="flex h-full flex-col border-r border-slate-200 bg-card text-slate-700" aria-label="Main menu">
      <div className="flex h-16 items-center gap-2.5 px-5">
        <Logo />
        <span className="text-[19px] font-extrabold tracking-tight text-slate-900">worksbridge</span>
      </div>
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {groups.map((g) => (
          <div key={g} className="pt-4">
            <p className="px-3 pb-1.5 text-xs font-semibold text-slate-400">{g}</p>
            <ul className="space-y-0.5">
              {items.filter((n) => n.group === g).map(({ href, label, icon: Icon }) => {
                const active = isActive(href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-full px-3.5 py-2 text-sm font-semibold ${
                        active ? "bg-mint text-brand-600" : "hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-slate-200 p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mint text-sm font-bold text-brand-600">{initials}</div>
          <Link href="/account" className="min-w-0 flex-1 hover:opacity-80" title="Your account">
            <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">
              {user.businessName} · <span className="capitalize">{user.role}</span>
            </p>
          </Link>
          <form action={signOut}>
            <button aria-label="Log out" title="Log out" className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">{sidebar}</aside>

      {/* Mobile slide-out menu */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="relative h-full w-72 max-w-[85%] shadow-xl">
            {sidebar}
            <button
              aria-label="Close menu"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-4 rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </aside>
        </div>
      )}

      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-card px-4 sm:px-6">
        <button aria-label="Open menu" onClick={() => setOpen(true)} className="-ml-1 rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden">
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 lg:hidden">
          <Logo />
          <span className="text-lg font-extrabold tracking-tight text-slate-900">worksbridge</span>
        </div>
        <p className="hidden truncate text-sm font-medium text-slate-700 lg:block">{user.businessName}</p>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          <Link
            href="/reminders"
            aria-label={`${alertCount} unread reminders`}
            className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100"
          >
            <Bell className="h-5 w-5" />
            {alertCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold text-white">
                {alertCount}
              </span>
            )}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] p-4 sm:p-6">{children}</main>
    </div>
  );
}

export function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
      {/* shortcut: placeholder mark until the new logo is chosen */}
      <circle cx="16" cy="16" r="16" fill="#12c26b" />
      <path d="M6.5 11 Q11 26 16 15 Q21 26 25.5 11" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
