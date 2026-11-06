import type { NextConfig } from "next";

// The API server lives in backend/ (its own Next.js app). The website forwards every /api call to it,
// so the browser only ever talks to one address and cookies work without any extra setup.
// Its keys are read from frontend/.env.local by Next.js itself.
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4000";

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
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      {
        source: "/:file(.*\\.(?:webp|png|jpg|svg|woff2))",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
    ];
  },
};

export default nextConfig;
