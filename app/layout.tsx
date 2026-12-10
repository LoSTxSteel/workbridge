import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { getDemoData } from "@/lib/demo-data";
import { urgency } from "@/lib/dates";
import "./globals.css";

// Render on every request so "today", overdue items and reminders are always current.
export const dynamic = "force-dynamic";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Workbridge — Everything your business needs. All in one place.",
  description: "Jobs, employees, finances, machinery, customers and reminders in one place.",
};

export const viewport: Viewport = { themeColor: "#0f1b33" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const today = new Date();
  const alertCount = getDemoData(today).reminders.filter((r) => urgency(r.due, today) !== "upcoming").length;

  return (
    <html lang="en-GB" className={inter.variable}>
      <body>
        <AppShell alertCount={alertCount}>{children}</AppShell>
      </body>
    </html>
  );
}
