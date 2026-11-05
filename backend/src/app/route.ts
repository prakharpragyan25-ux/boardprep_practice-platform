import { NextResponse } from "next/server";

// A quick check that the API is up: open http://localhost:4000 in a browser.
export function GET() {
  return NextResponse.json({ ok: true, service: "boardprep-api" });
}
