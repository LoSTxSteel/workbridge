import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Archivo, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" }); // wide, sign-writing feel for headlines
const plex = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex", display: "swap" });

export const metadata: Metadata = {
  title: "Worksbridge — Everything your business needs. All in one place.",
  description: "Jobs, employees, finances, plant hire, customers and reminders in one place.",
};

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light dark", viewportFit: "cover" }; // cover: lets the phone tab bar sit above the iPhone home bar

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const dark = (await cookies()).get("theme")?.value === "dark"; // light unless the user chose dark
  return (
    <html lang="en-GB" className={`${plex.variable} ${archivo.variable} ${dark ? "dark" : ""}`}>
      <body>
        {children}
      </body>
    </html>
  );
}
