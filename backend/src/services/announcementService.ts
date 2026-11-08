import { getSupabaseAdmin, HttpError, backendSupabaseConfigured } from "../config/supabaseAdmin";
import { isUuid } from "./doubtService";

export type AnnouncementPriority = "low" | "normal" | "urgent";

export type AnnouncementRecord = {
  id: string;
  title: string;
  content: string;
  targetClasses: string[];
  authorId: string;
  authorName: string;
  priority: AnnouncementPriority;
  isActive: boolean;
  isPinned: boolean;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AnnouncementInput = {
  title: string;
  content: string;
  targetClasses?: string[];
  priority?: AnnouncementPriority;
  isActive?: boolean;
  isPinned?: boolean;
  expiresAt?: string | null;
  authorName?: string;
};

type Row = {
  id: string;
  title: string;
  content: string;
  target_classes: string[];
  author_id: string;
  author_name: string;
  priority: AnnouncementPriority;
  is_active: boolean;
  is_pinned: boolean;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
};

const COLUMNS = "id, title, content, target_classes, author_id, author_name, priority, is_active, is_pinned, expires_at, created_at, updated_at";

export function toAnnouncementRecord(r: Row): AnnouncementRecord {
  return {
    id: r.id,
    title: r.title,
    content: r.content,
    targetClasses: Array.isArray(r.target_classes) ? r.target_classes : [],
    authorId: r.author_id,
    authorName: r.author_name || "Teacher",
    priority: r.priority || "normal",
    isActive: Boolean(r.is_active),
    isPinned: Boolean(r.is_pinned),
    expiresAt: r.expires_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

async function resolveAuthor(authorId: string, authorName?: string): Promise<{ id: string; name: string }> {
  const db = getSupabaseAdmin();
  if (isUuid(authorId)) {
    const { data } = await db.from("profiles").select("id, full_name").eq("id", authorId).maybeSingle();
    if (data?.id) {
      return { id: data.id, name: authorName || data.full_name || "Teacher" };
    }
  }

  // Fallback to first teacher profile for foreign key compliance
  const { data: teacher } = await db.from("profiles").select("id, full_name").eq("role", "teacher").limit(1).maybeSingle();
  if (teacher?.id) {
    return { id: teacher.id, name: authorName || teacher.full_name || "Teacher" };
  }

  const { data: anyProf } = await db.from("profiles").select("id, full_name").limit(1).maybeSingle();
  if (anyProf?.id) {
    return { id: anyProf.id, name: authorName || anyProf.full_name || "Teacher" };
  }

  throw new HttpError(400, "No profile found to associate as announcement author.");
}

export function validatePriority(raw: unknown): AnnouncementPriority {
  if (raw === "urgent" || raw === "low" || raw === "normal") return raw;
  if (raw === "high") return "urgent";
  if (raw === "medium") return "normal";
  return "normal";
}

/** Lists active and unexpired announcements for students */
export async function listActiveAnnouncements(classLevel?: number | string): Promise<AnnouncementRecord[]> {
  if (!backendSupabaseConfigured) return [];
  const db = getSupabaseAdmin();

  const nowIso = new Date().toISOString();
  const { data, error } = await db
    .from("announcements")
    .select(COLUMNS)
    .eq("is_active", true)
    .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw error;
  const rows = (data as Row[]) || [];

  if (!classLevel) return rows.map(toAnnouncementRecord);

  const targetClassStr = classLevel.toString();
  return rows
    .filter((r) => {
      const classes = Array.isArray(r.target_classes) ? r.target_classes : [];
      if (classes.length === 0 || classes.includes("all")) return true;
      return classes.some((c) => c === targetClassStr || c.startsWith(targetClassStr));
    })
    .map(toAnnouncementRecord);
}

/** Lists all announcements for teacher/admin management */
export async function listAllAnnouncements(): Promise<AnnouncementRecord[]> {
  if (!backendSupabaseConfigured) return [];
  const db = getSupabaseAdmin();

  const { data, error } = await db
    .from("announcements")
    .select(COLUMNS)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) throw error;
  return ((data as Row[]) || []).map(toAnnouncementRecord);
}

/** Creates a new announcement in Supabase */
export async function createAnnouncement(
  authorId: string,
  authorName: string,
  input: AnnouncementInput
): Promise<AnnouncementRecord> {
  if (!backendSupabaseConfigured) {
    throw new HttpError(500, "Backend database is not configured.");
  }

  const title = (input.title || "").trim();
  if (title.length < 3) throw new HttpError(400, "Announcement title must be at least 3 characters.");
  if (title.length > 255) throw new HttpError(400, "Announcement title must be under 255 characters.");

  const content = (input.content || "").trim();
  if (content.length < 5) throw new HttpError(400, "Announcement message must be at least 5 characters.");

  const priority = validatePriority(input.priority);
  const targetClasses = Array.isArray(input.targetClasses) && input.targetClasses.length > 0 ? input.targetClasses : ["all"];
  const isPinned = Boolean(input.isPinned);
  const isActive = input.isActive !== false;
  const expiresAt = input.expiresAt ? new Date(input.expiresAt).toISOString() : null;

  const resolvedAuthor = await resolveAuthor(authorId, authorName || input.authorName);

  const db = getSupabaseAdmin();
  const { data, error } = await db
    .from("announcements")
    .insert({
      title,
      content,
      target_classes: targetClasses,
      author_id: resolvedAuthor.id,
      author_name: resolvedAuthor.name,
      priority,
      is_pinned: isPinned,
      is_active: isActive,
      expires_at: expiresAt,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select(COLUMNS)
    .single();

  if (error) throw error;
  return toAnnouncementRecord(data as Row);
}

/** Updates an announcement (e.g. toggle pin, active, edit details) */
export async function updateAnnouncement(
  id: string,
  updates: Partial<AnnouncementInput>
): Promise<AnnouncementRecord> {
  if (!backendSupabaseConfigured) {
    throw new HttpError(500, "Backend database is not configured.");
  }
  if (!id || typeof id !== "string") throw new HttpError(400, "Announcement id is required.");

  const db = getSupabaseAdmin();
  const updatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (updates.title !== undefined) {
    const t = updates.title.trim();
    if (t.length < 3) throw new HttpError(400, "Title must be at least 3 characters.");
    updatePayload.title = t;
  }
  if (updates.content !== undefined) {
    const c = updates.content.trim();
    if (c.length < 5) throw new HttpError(400, "Message must be at least 5 characters.");
    updatePayload.content = c;
  }
  if (updates.priority !== undefined) {
    updatePayload.priority = validatePriority(updates.priority);
  }
  if (updates.targetClasses !== undefined) {
    updatePayload.target_classes = Array.isArray(updates.targetClasses) ? updates.targetClasses : ["all"];
  }
  if (updates.isPinned !== undefined) {
    updatePayload.is_pinned = Boolean(updates.isPinned);
  }
  if (updates.isActive !== undefined) {
    updatePayload.is_active = Boolean(updates.isActive);
  }
  if (updates.expiresAt !== undefined) {
    updatePayload.expires_at = updates.expiresAt ? new Date(updates.expiresAt).toISOString() : null;
  }

  const { data, error } = await db
    .from("announcements")
    .update(updatePayload)
    .eq("id", id)
    .select(COLUMNS)
    .single();

  if (error) throw error;
  if (!data) throw new HttpError(404, "Announcement not found.");
  return toAnnouncementRecord(data as Row);
}

/** Deletes an announcement */
export async function deleteAnnouncement(id: string): Promise<boolean> {
  if (!backendSupabaseConfigured) {
    throw new HttpError(500, "Backend database is not configured.");
  }
  if (!id || typeof id !== "string") throw new HttpError(400, "Announcement id is required.");

  const db = getSupabaseAdmin();
  const { error } = await db.from("announcements").delete().eq("id", id);
  if (error) throw error;
  return true;
}
