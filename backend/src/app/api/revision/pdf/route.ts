import { NextResponse } from "next/server";
import { handleRevisionPdf } from "@/functions/revision";
import { toBackendRequest } from "@/lib/nextAdapter";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const backendReq = await toBackendRequest(req);
  const res = await handleRevisionPdf(backendReq);
  const body = res.body as any;

  const url = new URL(req.url);
  const wantsJson =
    url.searchParams.get("json") === "1" ||
    url.searchParams.get("json") === "true" ||
    req.headers.get("accept")?.includes("application/json");

  if (wantsJson || res.status !== 200) {
    return NextResponse.json(body, {
      status: res.status,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const targetUrl = body?.signedUrl || body?.url;
  if (!targetUrl) {
    return NextResponse.json({ error: "PDF URL not found" }, { status: 404 });
  }

  return NextResponse.redirect(new URL(targetUrl, req.url), 302);
}

export async function POST(req: Request) {
  const backendReq = await toBackendRequest(req);
  const res = await handleRevisionPdf(backendReq);
  return NextResponse.json(res.body, { status: res.status, headers: { "Cache-Control": "no-store" } });
}
