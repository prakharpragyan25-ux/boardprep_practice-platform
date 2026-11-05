import path from "path";
import type { NextConfig } from "next";

const frontendDir = process.cwd();
const supabasePkg = path.join(frontendDir, "node_modules", "@supabase", "supabase-js");

const nextConfig: NextConfig = {
  // Server logic lives in ../backend/src and is imported as @backend/*. Both bundlers need to be told it is
  // allowed to read outside frontend/ and where to find packages for those files.
  turbopack: {
    root: path.join(frontendDir, ".."),
    resolveAlias: { "@supabase/supabase-js": "./node_modules/@supabase/supabase-js" },
  },
  webpack(config) {
    config.resolve.alias = { ...config.resolve.alias, "@supabase/supabase-js": supabasePkg };
    return config;
  },
  // Smaller pages: these packages are imported by name, so only the parts that are used are shipped.
  experimental: {
    externalDir: true,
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
