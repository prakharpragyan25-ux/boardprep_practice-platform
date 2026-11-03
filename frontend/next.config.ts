import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
