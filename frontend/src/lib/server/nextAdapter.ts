import { NextResponse } from "next/server";
import type { BackendResponse } from "@backend/functions/http";

/** Turns a Next.js Request into the framework-free shape the backend handlers take. */
export async function toBackendRequest(req: Request) {
  const headers: Record<string, string> = {};
  req.headers.forEach((v, k) => {
    headers[k.toLowerCase()] = v;
  });
  const query: Record<string, string> = {};
  new URL(req.url).searchParams.forEach((v, k) => {
    query[k] = v;
  });
  let body: unknown;
  if (req.method !== "GET" && req.method !== "HEAD") {
    body = await req.json().catch(() => undefined);
  }
  return { method: req.method, headers, query, body };
}

export const toNextResponse = (r: BackendResponse) => NextResponse.json(r.body, { status: r.status, headers: { "Cache-Control": "no-store" } });
