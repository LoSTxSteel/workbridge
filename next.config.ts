import type { NextConfig } from "next";

// Basic browser security headers on every page.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" }, // nobody can embed Workbridge in their own page (clickjacking)
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const config: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default config;
