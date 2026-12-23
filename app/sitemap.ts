import type { MetadataRoute } from "next";
import { GUIDES } from "@/lib/guides";

// Tells Google which public pages exist, so the CIS calculator and guides get found.
const SITE = "https://worksbridge.co.uk";
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/tools", "/cis-calculator", "/retention-calculator", "/reverse-charge-checker", "/riddor-checker", "/pricing", "/guides", "/terms", "/privacy", "/refunds", ...GUIDES.map((g) => `/guides/${g.slug}`)];
  return pages.map((p) => ({ url: SITE + p, priority: p === "" ? 1 : ["/tools", "/cis-calculator", "/retention-calculator", "/reverse-charge-checker", "/riddor-checker"].includes(p) ? 0.9 : 0.6 }));
}
