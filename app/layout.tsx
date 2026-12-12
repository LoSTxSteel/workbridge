import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { SupportChat } from "@/components/SupportChat";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  title: "Worksbridge — Everything your business needs. All in one place.",
  description: "Jobs, employees, finances, machinery, customers and reminders in one place.",
};

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light dark" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const dark = (await cookies()).get("theme")?.value === "dark"; // light unless the user chose dark
  return (
    <html lang="en-GB" className={`${jakarta.variable} ${dark ? "dark" : ""}`}>
      <body>
        {children}
        <SupportChat />
        <span className="pointer-events-none fixed bottom-1 left-2 z-50 text-[10px] text-slate-400 select-none">
          {process.env.NEXT_PUBLIC_APP_VERSION}
        </span>
      </body>
    </html>
  );
}
