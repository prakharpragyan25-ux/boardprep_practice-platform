import { NextResponse } from "next/server";
import { startServerSyncDaemon } from "@/lib/serverWarmup";

// A quick check that the API is up: open http://localhost:4000 in a browser.
export function GET() {
  startServerSyncDaemon();
  return NextResponse.json({ ok: true, service: "boardprep-api" });
}
