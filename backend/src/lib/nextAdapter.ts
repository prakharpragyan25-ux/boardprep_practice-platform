import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { serverCache } from "@/lib/serverCache";
import { startServerSyncDaemon } from "@/lib/serverWarmup";
import type { BackendResponse } from "@/functions/http";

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

/**
 * Converts a BackendResponse into a NextResponse with Stale-While-Revalidate
 * HTTP caching and ETag support for GET requests, while keeping mutations uncached.
 */
export const toNextResponse = (r: BackendResponse, req?: Request) => {
  startServerSyncDaemon();
  const isSuccess = r.status >= 200 && r.status < 300;
  const method = req?.method?.toUpperCase();
  const isRead = !method || method === "GET" || method === "HEAD";

  // Default 2.5 minutes (150s) fresh + 3 minutes (180s) stale-while-revalidate for successful reads
  const defaultCacheControl =
    isSuccess && isRead
      ? "private, max-age=150, stale-while-revalidate=180"
      : "no-store";

  const cacheControl = r.cacheControl ?? defaultCacheControl;
  const responseHeaders: Record<string, string> = {
    "Cache-Control": cacheControl,
    Vary: "Authorization, Cookie",
    "X-Server-Cache": isRead ? "SWR-ACTIVE" : "BYPASS",
    "X-Server-Cache-Hits": String(serverCache.stats().hits),
    ...(r.headers ?? {}),
  };

  if (isSuccess && isRead && cacheControl !== "no-store") {
    try {
      const serialized = JSON.stringify(r.body) ?? "";
      const etag = `"${createHash("sha1").update(serialized).digest("hex").slice(0, 20)}"`;
      responseHeaders["ETag"] = etag;

      const ifNoneMatch = req?.headers.get("if-none-match");
      if (ifNoneMatch && ifNoneMatch === etag) {
        return new NextResponse(null, { status: 304, headers: responseHeaders });
      }
    } catch {
      // ignore ETag calculation errors
    }
  }

  return NextResponse.json(r.body, {
    status: r.status,
    headers: responseHeaders,
  });
};
