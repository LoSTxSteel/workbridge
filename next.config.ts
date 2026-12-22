import type { NextConfig } from "next";

// Basic browser security headers on every page.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" }, // nobody can embed Workbridge in their own page (clickjacking)
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }, // browsers only ever use https for 2 years
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self' https://checkout.stripe.com https://billing.stripe.com; upgrade-insecure-requests" }, // safe subset: no framing, no injected <base>/plugins, forms only post to us (or on to Stripe), never plain http
];

// Version shown bottom-right: build date + commit, so it changes every deploy.
// Netlify sets COMMIT_REF; GitHub Actions sets GITHUB_SHA.
const sha = (process.env.COMMIT_REF ?? process.env.GITHUB_SHA ?? "local").slice(0, 7);
const version = `v${new Date().toISOString().slice(0, 10).replaceAll("-", ".")}-${sha}`;

const config: NextConfig = {
  poweredByHeader: false,
  experimental: {
    serverActions: { bodySizeLimit: "4mb" }, // spreadsheet imports (up to 2,000 rows)
    // Going back to a page you opened in the last 30 seconds shows it instantly instead of asking the server again.
    // Saving anything clears this, so your own changes always show straight away.
    staleTimes: { dynamic: 30 },
  },
  env: { NEXT_PUBLIC_APP_VERSION: version },
  // The old admin panel now lives in Support; old links and bookmarks still work.
  async redirects() {
    return [{ source: "/admin", destination: "/support", permanent: true }, { source: "/admin/:path*", destination: "/support/:path*", permanent: true }];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default config;
