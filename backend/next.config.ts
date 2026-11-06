import type { NextConfig } from "next";

// This server only answers API calls. Nobody opens it in a browser, so no badge and no framework header.
// Its keys are read from backend/.env.local by Next.js itself.
const nextConfig: NextConfig = {
  turbopack: {
    root: import.meta.dirname,
  },
  devIndicators: false,
  poweredByHeader: false,
};

export default nextConfig;
