import type { NextConfig } from "next";

// The API server lives in backend/ (its own Next.js app). The website forwards every /api call to it,
// so the browser only ever talks to one address and cookies work without any extra setup.
// Its keys are read from frontend/.env.local by Next.js itself.
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

const isDev = process.env.NODE_ENV !== "production";

// Supabase is the only third-party origin the browser talks to. Auth, storage and realtime
// (websocket) all live under the project origin, so a wildcard keeps custom domains working.
const supabaseOrigin = (() => {
  try {
    return process.env.NEXT_PUBLIC_SUPABASE_URL
      ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
      : "";
  } catch {
    return "";
  }
})();

const connectSources = [
  "'self'",
  "https://*.supabase.co",
  "wss://*.supabase.co",
  ...(supabaseOrigin ? [supabaseOrigin, supabaseOrigin.replace(/^https:/, "wss:")] : []),
  ...(isDev ? ["ws:", "http://localhost:*"] : []),
];

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  // Next.js injects small inline bootstrap scripts; 'unsafe-eval' is only needed by the dev compiler.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://*.supabase.co${supabaseOrigin ? ` ${supabaseOrigin}` : ""}`,
  "font-src 'self' data:",
  `connect-src ${connectSources.join(" ")}`,
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  // HSTS is only meaningful (and only safe) over HTTPS in production.
  ...(isDev
    ? []
    : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
];

const nextConfig: NextConfig = {
  turbopack: {
    root: import.meta.dirname,
  },
  // no Next.js badge in the corner of the screen while developing
  devIndicators: false,
  poweredByHeader: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` }];
  },
  // Smaller pages: these packages are imported by name, so only the parts that are used are shipped.
  experimental: {
    optimizePackageImports: ["gsap", "motion"],
  },
  // Images in /public never change under the same name, so browsers may keep them for a week.
  async headers() {
    return [
      // Apply security headers to every route, including HTML and API responses.
      { source: "/:path*", headers: securityHeaders },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      {
        source: "/:file(.*\\.(?:webp|png|jpg|svg|woff2))",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
    ];
  },
};

export default nextConfig;
