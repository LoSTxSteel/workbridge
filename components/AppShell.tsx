"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, LogOut, MoreHorizontal, Pin, X } from "lucide-react";
import { NAV } from "@/lib/nav";
import { tabsFor } from "@/lib/pins";
import { usePinMenu } from "./PinMenu";
import { signOut } from "@/app/auth/actions";
import type { Role } from "@/lib/supabase/server";
import { ThemeToggle } from "./ThemeToggle";
import { SearchBox } from "./SearchBox";
import { DemoMode } from "./DemoMode";
import { WelcomeTour } from "./WelcomeTour";

type User = { name: string; role: Role; businessName: string; pro: boolean; demo?: boolean; pinScope: string; newFirm?: boolean };

export function AppShell({ alertCount, user, children }: { alertCount: number; user: User; children: React.ReactNode }) {
  const initials = user.name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]); // close the mobile menu after navigating

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const items = NAV.filter((n) => n.roles.includes(user.role) && (!n.pro || user.pro)); // hide what their plan doesn't include
  // Phone tab bar: the pages people use most on site, plus "More" for the full menu.
  const TAB_ORDER = ["/dashboard", "/my-jobs", "/jobs", "/calendar", "/leave", "/expenses", "/reminders", "/customers", "/account"];
  const { pins, handlers, menu } = usePinMenu(user.pinScope);
  const tabs = tabsFor(items, pins, TAB_ORDER); // pinned shortcuts first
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
                      {...handlers(href, label)}
                      aria-current={active ? "page" : undefined}
                      className={`no-callout flex items-center gap-3 rounded-full px-3.5 py-2 text-sm font-semibold ${
                        active ? "bg-mint text-brand-600" : "hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                      {label}
                      {pins.includes(href) && <Pin className="ml-auto h-3.5 w-3.5 text-slate-400" aria-label="Shortcut" />}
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
          <form action={signOut} data-demo-ok>
            <button aria-label="Log out" title="Log out" className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </nav>
  );

  return (
    <div className="has-tabbar min-h-screen lg:pl-64">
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
        <div className="flex items-center gap-2 lg:hidden">
          <Logo />
          <span className="text-lg font-extrabold tracking-tight text-slate-900">worksbridge</span>
        </div>
        <p className="hidden truncate text-sm font-medium text-slate-700 lg:block">{user.businessName}</p>
        <div className="ml-auto flex items-center gap-2">
          <SearchBox />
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

      <main className="mx-auto max-w-[1400px] p-4 pb-28 sm:p-6 sm:pb-28 lg:pb-6">
        {user.demo && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0f172a] px-4 py-3 text-sm text-white">
            <p><strong>You&apos;re looking around a demo firm.</strong> Click anywhere you like. Nothing can be changed or saved.</p>
            <DemoMode />
            <a href="/demo/exit" className="rounded-full bg-brand-600 px-4 py-2 font-semibold text-white hover:bg-brand-500">Start your free trial</a>
          </div>
        )}
        {children}
        <footer className="mt-12 border-t border-slate-200 pt-4 text-center text-xs text-slate-400">Worksbridge {process.env.NEXT_PUBLIC_APP_VERSION}</footer>
      </main>

      {/* Phone and tablet tab bar */}
      <nav aria-label="Quick menu" className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
        <ul className="mx-auto flex max-w-lg">
          {tabs.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return (
              <li key={href} className="flex-1">
                <Link href={href} {...handlers(href, label)} aria-current={active ? "page" : undefined} className={`no-callout flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-semibold ${active ? "text-brand-600" : "text-slate-500"}`}>
                  <span className={`flex h-7 w-12 items-center justify-center rounded-full ${active ? "bg-mint" : ""}`}><Icon className="h-5 w-5" aria-hidden /></span>
                  {label}
                </Link>
              </li>
            );
          })}
          <li className="flex-1">
            <button onClick={() => setOpen(true)} className="flex min-h-[60px] w-full flex-col items-center justify-center gap-1 text-[11px] font-semibold text-slate-500">
              <span className="flex h-7 w-12 items-center justify-center rounded-full"><MoreHorizontal className="h-5 w-5" aria-hidden /></span>
              More
            </button>
          </li>
        </ul>
      </nav>
      {menu}
      {!user.demo && <WelcomeTour scope={user.pinScope} auto={Boolean(user.newFirm) && (user.role === "owner" || user.role === "admin")} pages={items.map((n) => n.href)} />}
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
