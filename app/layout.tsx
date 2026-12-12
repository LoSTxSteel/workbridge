import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Archivo } from "next/font/google";
import "./globals.css";
import { SupportChat } from "@/components/SupportChat";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", display: "swap" });

export const metadata: Metadata = {
  title: "Workbridge — Everything your business needs. All in one place.",
  description: "Jobs, employees, finances, machinery, customers and reminders in one place.",
};

export const viewport: Viewport = { themeColor: "#151b22", colorScheme: "dark light" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const light = (await cookies()).get("theme")?.value === "light"; // dark mode unless the user chose light
  return (
    <html lang="en-GB" className={`${archivo.variable} ${light ? "" : "dark"}`}>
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
