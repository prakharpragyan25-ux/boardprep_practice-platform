import {
  backendSupabaseConfigured,
  getSupabaseAdmin,
  HttpError,
} from "../config/supabaseAdmin";
import { serverCache } from "../lib/serverCache";
import { isUuid } from "../services/doubtService";
import {
  asObject,
  authenticate,
  fail,
  ok,
  okPrivateRead,
  toResponse,
  type BackendRequest,
  type BackendResponse,
} from "./http";

export type UserProfileData = {
  userId: string;
  role: "student" | "teacher" | "admin";
  classLevel: 10 | 12;
  section: string | null;
  subject: string | null;
};

/**
 * Server-side profile cache & write-behind handler (`/api/profile`).
 * Takes profile reads and `class_level` updates off the client's direct Supabase connection:
 * - GET returns the user's profile from the server cache (3 min fresh + 10 min SWR).
 * - PATCH updates the user's `class_level` immediately in the server cache and asynchronously
 *   syncs it to `public.profiles` via the server's write-behind queue.
 */
export async function handleProfile(req: BackendRequest): Promise<BackendResponse> {
  try {
    const user = await authenticate(req);
    const cacheKey = `profile:user:${user.userId}`;

    if (req.method === "GET") {
      const profile = await serverCache.getOrFetch<UserProfileData>(
        cacheKey,
        async () => {
          if (!backendSupabaseConfigured || !isUuid(user.userId)) {
            return {
              userId: user.userId,
              role: user.role,
              classLevel: (user.classLevel === 12 ? 12 : 10) as 10 | 12,
              section: user.role === "teacher" ? null : "A",
              subject: user.subject ?? null,
            };
          }
          const db = getSupabaseAdmin();
          const { data } = await db
            .from("profiles")
            .select("role, class_level, section, subject")
            .eq("id", user.userId)
            .maybeSingle();

          const role =
            data?.role === "teacher" || data?.role === "admin"
              ? data.role
              : user.role;
          const classLevel: 10 | 12 =
            Number(data?.class_level ?? user.classLevel) === 12 ? 12 : 10;
          const section =
            role === "teacher"
              ? null
              : data?.section?.trim() || "A";
          const subject =
            role === "teacher"
              ? data?.subject?.trim() || user.subject || "Mathematics"
              : null;

          return {
            userId: user.userId,
            role,
            classLevel,
            section,
            subject,
          };
        },
        {
          ttlMs: 3 * 60 * 1000,
          staleWhileRevalidateMs: 10 * 60 * 1000,
          tags: ["users", "auth", `profile:${user.userId}`],
        }
      );

      return okPrivateRead({ profile });
    }

    if (req.method === "PATCH" || req.method === "POST") {
      const body = asObject(req.body);
      const rawClass = body.classLevel ?? body.class_level;
      const classLevel: 10 | 12 = Number(rawClass) === 12 ? 12 : 10;
      if (Number(rawClass) !== 10 && Number(rawClass) !== 12) {
        throw new HttpError(400, "Class level must be 10 or 12.");
      }

      const existing = serverCache.getEntry<UserProfileData>(cacheKey)?.value;
      const updated: UserProfileData = {
        userId: user.userId,
        role: existing?.role ?? user.role,
        classLevel,
        section: existing?.section ?? (user.role === "teacher" ? null : "A"),
        subject: existing?.subject ?? user.subject ?? null,
      };

      // Update server memory immediately so subsequent reads are instant
      // Drop the old auth/profile snapshots first, then write the new value. The old order
      // cleared the entry it had just written because it carried the same tags.
      serverCache.invalidateByTags("users", "auth");
      serverCache.set(cacheKey, updated, {
        ttlMs: 3 * 60 * 1000,
        staleWhileRevalidateMs: 10 * 60 * 1000,
        tags: ["users", "auth", `profile:${user.userId}`],
      });

      // Asynchronously persist to Supabase on the server via write-behind queue
      if (backendSupabaseConfigured && isUuid(user.userId)) {
        serverCache.enqueueWriteBehind(`profile:class:${user.userId}`, async () => {
          const db = getSupabaseAdmin();
          await db
            .from("profiles")
            .update({ class_level: classLevel })
            .eq("id", user.userId);
        });
      }

      return ok({ ok: true, profile: updated });
    }

    return fail(405, "Method not allowed.");
  } catch (err) {
    return toResponse(err);
  }
}
