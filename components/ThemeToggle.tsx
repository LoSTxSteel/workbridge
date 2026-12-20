"use client";

import { Moon, Sun } from "lucide-react";

// Flips <html class="dark"> straight away and remembers the choice for a year in a cookie the server reads.
export function ThemeToggle() {
  function toggle() {
    // The public website has its own wrapper (dark unless the visitor chose light); the app uses <html>.
    const dark = (document.querySelector("[data-site]") ?? document.documentElement).classList.toggle("dark");
    document.documentElement.classList.toggle("dark", dark);
    document.cookie = `theme=${dark ? "dark" : "light"}; path=/; max-age=31536000; samesite=lax`;
  }
  return (
    <button onClick={toggle} aria-label="Switch between dark and light mode" title="Dark / light mode" className="rounded-full p-2 text-slate-600 hover:bg-slate-100">
      <Moon className="h-5 w-5 dark:hidden" />
      <Sun className="hidden h-5 w-5 dark:block" />
    </button>
  );
}
