import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Workbridge — Everything your business needs. All in one place.",
  description: "Jobs, employees, finances, machinery, customers and reminders in one place.",
};

export const viewport: Viewport = { themeColor: "#0f1b33" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}
