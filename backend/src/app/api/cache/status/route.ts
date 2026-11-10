import { NextResponse } from "next/server";
import { getServerSyncStatus, runServerCacheSync, startServerSyncDaemon } from "@/lib/serverWarmup";

export const dynamic = "force-dynamic";

/**
 * GET /api/cache/status: Returns server-side cache metrics and background sync status.
 * POST /api/cache/status: Triggers an immediate server-side cache sync with the database.
 */
export async function GET() {
  startServerSyncDaemon();
  return NextResponse.json(
    {
      ok: true,
      ...getServerSyncStatus(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST() {
  startServerSyncDaemon();
  const syncResult = await runServerCacheSync(true);
  return NextResponse.json(
    {
      ...syncResult,
      ...getServerSyncStatus(),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
