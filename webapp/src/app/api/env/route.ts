import { NextResponse } from "next/server";
import { getPublicRuntimeEnv } from "@/config/rootEnv";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  const publicEnv = getPublicRuntimeEnv();
  const body = `window.__BOARDPREP_ENV__=${JSON.stringify(publicEnv)};`;
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
