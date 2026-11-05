import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE,
  adminAttemptAllowed,
  adminKeyConfigured,
  checkAdminKey,
  clearAdminFailures,
  hasAdminSession,
  recordAdminFailure,
  signAdminToken,
} from "@/config/adminKey";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };
const clientIp = (req: Request) => (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();

/** Is there a valid admin-key session? Used to keep the signed-in screen honest. */
export async function GET(req: Request) {
  return NextResponse.json({ admin: hasAdminSession(req.headers.get("cookie")) }, { headers: noStore });
}

/** Checks the admin key and, if it is right, starts an 8 hour admin session (an HttpOnly cookie the browser cannot read). */
export async function POST(req: Request) {
  const ip = clientIp(req);
  if (!adminKeyConfigured()) {
    return NextResponse.json({ error: "The admin key is not set up on this server." }, { status: 503, headers: noStore });
  }
  if (!adminAttemptAllowed(ip)) {
    return NextResponse.json({ error: "Too many wrong tries. Wait 15 minutes." }, { status: 429, headers: noStore });
  }
  const body = (await req.json().catch(() => ({}))) as { key?: unknown };
  if (!checkAdminKey(body.key)) {
    recordAdminFailure(ip);
    return NextResponse.json({ error: "That admin key is not right." }, { status: 401, headers: noStore });
  }
  clearAdminFailures(ip);
  const { token, maxAgeSeconds } = signAdminToken();
  const res = NextResponse.json({ ok: true }, { headers: noStore });
  res.cookies.set(ADMIN_COOKIE, token, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: maxAgeSeconds });
  return res;
}

/** Ends the admin session. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true }, { headers: noStore });
  res.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, sameSite: "strict", path: "/", maxAge: 0 });
  return res;
}
