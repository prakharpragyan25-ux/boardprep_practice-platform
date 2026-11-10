import { bearerToken, HttpError, verifyStudentToken, type VerifiedUser } from "../config/supabaseAdmin";

/** Framework-free request/response shapes so handlers can be called from Next.js routes or tests. */
export type BackendRequest = {
  method: string;
  /** Header names must be lower-case. */
  headers: Record<string, string | undefined>;
  query?: Record<string, string | undefined>;
  body?: unknown;
};
export type BackendResponse = {
  status: number;
  body: unknown;
  cacheControl?: string;
  headers?: Record<string, string>;
};

export const ok = (
  body: unknown,
  status = 200,
  cacheControl?: string,
  headers?: Record<string, string>
): BackendResponse => ({
  status,
  body,
  ...(cacheControl ? { cacheControl } : {}),
  ...(headers ? { headers } : {}),
});

export const fail = (status: number, error: string): BackendResponse => ({
  status,
  body: { error },
  cacheControl: "no-store",
});

export function authenticate(req: BackendRequest): Promise<VerifiedUser> {
  return verifyStudentToken(bearerToken(req.headers["authorization"]));
}

export function asObject(body: unknown): Record<string, unknown> {
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}

/** Turns anything thrown into a response; unexpected errors are logged, not leaked. */
export function toResponse(err: unknown): BackendResponse {
  if (err instanceof HttpError) return fail(err.status, err.message);
  console.error(err);
  return fail(500, "Something went wrong. Please try again.");
}
