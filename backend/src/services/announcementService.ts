import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getSupabaseAdmin, HttpError, backendSupabaseConfigured } from "../config/supabaseAdmin";
import { serverCache } from "../lib/serverCache";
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
  target_classes: string[] | string | null;
  author_id: string | null;
  author_name: string | null;
  priority: AnnouncementPriority | null;
  is_active: boolean | null;
  is_pinned: boolean | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
};

const COLUMNS = "id, title, content, target_classes, author_id, author_name, priority, is_active, is_pinned, expires_at, created_at, updated_at";

const CUSTOM_ANNOUNCEMENTS_STORE_PATH = path.join(process.cwd(), ".data", "custom-announcements.json");
let memoryAnnouncementsStore: AnnouncementRecord[] | null = null;

function loadLocalAnnouncementsStore(): AnnouncementRecord[] {
  if (memoryAnnouncementsStore) return memoryAnnouncementsStore;
  try {
    if (fs.existsSync(CUSTOM_ANNOUNCEMENTS_STORE_PATH)) {
      const raw = fs.readFileSync(CUSTOM_ANNOUNCEMENTS_STORE_PATH, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memoryAnnouncementsStore = parsed;
        return memoryAnnouncementsStore;
      }
    }
  } catch {
    // ignore read errors
  }
  memoryAnnouncementsStore = [];
  return memoryAnnouncementsStore;
}

function saveLocalAnnouncementsStore(items: AnnouncementRecord[]) {
  memoryAnnouncementsStore = items;
  try {
    fs.mkdirSync(path.dirname(CUSTOM_ANNOUNCEMENTS_STORE_PATH), { recursive: true });
    fs.writeFileSync(CUSTOM_ANNOUNCEMENTS_STORE_PATH, JSON.stringify(items, null, 2), "utf8");
  } catch {
    // ignore write errors
  }
}

export function normalizeTargetClasses(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    const cleaned = raw.map((c) => String(c).trim()).filter(Boolean);
    return cleaned.length > 0 ? cleaned : ["all"];
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return ["all"];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.map((c) => String(c).trim()).filter(Boolean);
          return cleaned.length > 0 ? cleaned : ["all"];
        }
      } catch {}
    }
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      const inner = trimmed.slice(1, -1);
      const parts = inner.split(",").map((s) => s.replace(/^["']|["']$/g, "").trim()).filter(Boolean);
      return parts.length > 0 ? parts : ["all"];
    }
    return trimmed.split(",").map((s) => s.trim()).filter(Boolean);
  }
  return ["all"];
}

export function toAnnouncementRecord(r: Row): AnnouncementRecord {
  return {
    id: String(r.id),
    title: String(r.title || ""),
    content: String(r.content || ""),
    targetClasses: normalizeTargetClasses(r.target_classes),
    authorId: String(r.author_id || "teacher"),
    authorName: r.author_name || "Teacher",
    priority: validatePriority(r.priority),
    isActive: r.is_active !== false,
    isPinned: Boolean(r.is_pinned),
    expiresAt: r.expires_at || null,
    createdAt: r.created_at || new Date().toISOString(),
    updatedAt: r.updated_at || r.created_at || new Date().toISOString(),
  };
}

async function resolveAuthor(authorId: string, authorName?: string): Promise<{ id: string | null; name: string }> {
  const fallbackName = authorName?.trim() || "Teacher";
  if (!backendSupabaseConfigured) {
    return { id: isUuid(authorId) ? authorId : null, name: fallbackName };
  }

  try {
    const db = getSupabaseAdmin();
    if (isUuid(authorId)) {
      const { data } = await db.from("profiles").select("id, full_name").eq("id", authorId).maybeSingle();
      if (data?.id) {
        return { id: data.id, name: authorName?.trim() || data.full_name || "Teacher" };
      }
    }

    // Fallback to first teacher or admin profile for foreign key compliance
    const { data: teacher } = await db
      .from("profiles")
      .select("id, full_name")
      .in("role", ["teacher", "admin"])
      .limit(1)
      .maybeSingle();
    if (teacher?.id) {
      return { id: teacher.id, name: authorName?.trim() || teacher.full_name || "Teacher" };
    }

    const { data: anyProf } = await db.from("profiles").select("id, full_name").limit(1).maybeSingle();
    if (anyProf?.id) {
      return { id: anyProf.id, name: authorName?.trim() || anyProf.full_name || "Teacher" };
    }
  } catch {
    // ignore profile lookup errors
  }

  return { id: null, name: fallbackName };
}

export function validatePriority(raw: unknown): AnnouncementPriority {
  if (raw === "urgent" || raw === "low" || raw === "normal") return raw;
  if (raw === "high") return "urgent";
  if (raw === "medium") return "normal";
  return "normal";
}

function sortAnnouncements(list: AnnouncementRecord[]): AnnouncementRecord[] {
  return [...list].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function matchesClassFilter(targetClasses: string[], classLevel?: number | string): boolean {
  if (!classLevel || classLevel === "all") return true;
  const classes = normalizeTargetClasses(targetClasses).map((c) => c.toLowerCase());
  if (classes.length === 0 || classes.includes("all")) return true;
  const targetStr = String(classLevel).toLowerCase().trim();
  const numericMatch = targetStr.match(/10|12/);
  const baseClass = numericMatch ? numericMatch[0] : targetStr;
  return classes.some(
    (c) =>
      c === targetStr ||
      c === baseClass ||
      c.startsWith(baseClass) ||
      c.includes(`class ${baseClass}`) ||
      c.includes(`class-${baseClass}`)
  );
}

/**
 * Lists all announcements for teacher/admin management (merging Supabase and local store).
 * Cached on the server (2.5 min fresh + 5 min SWR) and immediately invalidated on write.
 */
export async function listAllAnnouncements(): Promise<AnnouncementRecord[]> {
  return serverCache.getOrFetch<AnnouncementRecord[]>(
    "announcements:all",
    async () => {
      const localItems = loadLocalAnnouncementsStore();
      const dbItems: AnnouncementRecord[] = [];

      if (backendSupabaseConfigured) {
        try {
          const db = getSupabaseAdmin();
          const { data, error } = await db
            .from("announcements")
            .select(COLUMNS)
            .order("is_pinned", { ascending: false })
            .order("created_at", { ascending: false })
            .limit(100);

          if (!error && Array.isArray(data)) {
            for (const r of data as Row[]) {
              dbItems.push(toAnnouncementRecord(r));
            }
          }
        } catch {
          // Table might not exist yet or connection failed; fall back to localItems
        }
      }

      const byId = new Map<string, AnnouncementRecord>();
      for (const item of [...dbItems, ...localItems]) {
        if (!byId.has(item.id)) {
          byId.set(item.id, item);
        }
      }

      return sortAnnouncements(Array.from(byId.values()));
    },
    {
      ttlMs: 150 * 1000,
      staleWhileRevalidateMs: 300 * 1000,
      tags: ["announcements"],
    }
  );
}

/** Lists active and unexpired announcements for students */
export async function listActiveAnnouncements(classLevel?: number | string): Promise<AnnouncementRecord[]> {
  const all = await listAllAnnouncements();
  const nowMs = Date.now();

  return all.filter((item) => {
    if (!item.isActive) return false;
    if (item.expiresAt) {
      const expMs = new Date(item.expiresAt).getTime();
      if (!Number.isNaN(expMs) && expMs <= nowMs) return false;
    }
    return matchesClassFilter(item.targetClasses, classLevel);
  });
}

/** Creates a new announcement in Supabase and local fallback store */
export async function createAnnouncement(
  authorId: string,
  authorName: string,
  input: AnnouncementInput
): Promise<AnnouncementRecord> {
  const title = (input.title || "").trim();
  if (title.length < 3) throw new HttpError(400, "Announcement title must be at least 3 characters.");
  if (title.length > 255) throw new HttpError(400, "Announcement title must be under 255 characters.");

  const content = (input.content || "").trim();
  if (content.length < 5) throw new HttpError(400, "Announcement message must be at least 5 characters.");

  const priority = validatePriority(input.priority);
  const targetClasses = normalizeTargetClasses(input.targetClasses);
  const isPinned = Boolean(input.isPinned);
  const isActive = input.isActive !== false;
  const expiresAt = input.expiresAt ? new Date(input.expiresAt).toISOString() : null;
  const nowIso = new Date().toISOString();
  const id = randomUUID();

  const resolvedAuthor = await resolveAuthor(authorId, authorName || input.authorName);

  let createdRecord: AnnouncementRecord | null = null;

  if (backendSupabaseConfigured) {
    try {
      const db = getSupabaseAdmin();
      const insertPayload: Record<string, unknown> = {
        id,
        title,
        content,
        target_classes: targetClasses,
        author_name: resolvedAuthor.name,
        priority,
        is_pinned: isPinned,
        is_active: isActive,
        expires_at: expiresAt,
        created_at: nowIso,
        updated_at: nowIso,
      };
      if (resolvedAuthor.id) {
        insertPayload.author_id = resolvedAuthor.id;
      }

      const { data, error } = await db
        .from("announcements")
        .insert(insertPayload)
        .select(COLUMNS)
        .single();

      if (!error && data) {
        createdRecord = toAnnouncementRecord(data as Row);
      } else if (error && insertPayload.author_id) {
        // Retry without author_id if foreign key constraint failed
        delete insertPayload.author_id;
        const retry = await db
          .from("announcements")
          .insert(insertPayload)
          .select(COLUMNS)
          .single();
        if (!retry.error && retry.data) {
          createdRecord = toAnnouncementRecord(retry.data as Row);
        }
      }
    } catch {
      // Fallback to local store below
    }
  }

  if (!createdRecord) {
    createdRecord = {
      id,
      title,
      content,
      targetClasses,
      authorId: resolvedAuthor.id || authorId || "teacher",
      authorName: resolvedAuthor.name,
      priority,
      isActive,
      isPinned,
      expiresAt,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  const existing = loadLocalAnnouncementsStore().filter((a) => a.id !== createdRecord!.id);
  saveLocalAnnouncementsStore([createdRecord, ...existing]);
  serverCache.invalidateByTags("announcements");

  return createdRecord;
}

/** Updates an announcement (e.g. toggle pin, active, edit details) */
export async function updateAnnouncement(
  id: string,
  updates: Partial<AnnouncementInput>
): Promise<AnnouncementRecord> {
  if (!id || typeof id !== "string") throw new HttpError(400, "Announcement id is required.");

  const nowIso = new Date().toISOString();
  const updatePayload: Record<string, unknown> = {
    updated_at: nowIso,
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
    updatePayload.target_classes = normalizeTargetClasses(updates.targetClasses);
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

  let updatedRecord: AnnouncementRecord | null = null;

  if (backendSupabaseConfigured) {
    try {
      const db = getSupabaseAdmin();
      const { data, error } = await db
        .from("announcements")
        .update(updatePayload)
        .eq("id", id)
        .select(COLUMNS)
        .maybeSingle();

      if (!error && data) {
        updatedRecord = toAnnouncementRecord(data as Row);
      }
    } catch {
      // Fallback to local store below
    }
  }

  const localItems = loadLocalAnnouncementsStore();
  const localIdx = localItems.findIndex((a) => a.id === id);

  if (localIdx !== -1) {
    const current = localItems[localIdx];
    const merged: AnnouncementRecord = updatedRecord ?? {
      ...current,
      title: updates.title !== undefined ? updates.title.trim() : current.title,
      content: updates.content !== undefined ? updates.content.trim() : current.content,
      priority: updates.priority !== undefined ? validatePriority(updates.priority) : current.priority,
      targetClasses: updates.targetClasses !== undefined ? normalizeTargetClasses(updates.targetClasses) : current.targetClasses,
      isPinned: updates.isPinned !== undefined ? Boolean(updates.isPinned) : current.isPinned,
      isActive: updates.isActive !== undefined ? Boolean(updates.isActive) : current.isActive,
      expiresAt: updates.expiresAt !== undefined ? (updates.expiresAt ? new Date(updates.expiresAt).toISOString() : null) : current.expiresAt,
      updatedAt: nowIso,
    };
    localItems[localIdx] = merged;
    saveLocalAnnouncementsStore(localItems);
    serverCache.invalidateByTags("announcements");
    return merged;
  }

  if (updatedRecord) {
    saveLocalAnnouncementsStore([updatedRecord, ...localItems]);
    serverCache.invalidateByTags("announcements");
    return updatedRecord;
  }

  throw new HttpError(404, "Announcement not found.");
}

/** Deletes an announcement */
export async function deleteAnnouncement(id: string): Promise<boolean> {
  if (!id || typeof id !== "string") throw new HttpError(400, "Announcement id is required.");

  if (backendSupabaseConfigured) {
    try {
      const db = getSupabaseAdmin();
      await db.from("announcements").delete().eq("id", id);
    } catch {
      // ignore db error if table doesn't exist
    }
  }

  const localItems = loadLocalAnnouncementsStore();
  const nextLocal = localItems.filter((a) => a.id !== id);
  saveLocalAnnouncementsStore(nextLocal);
  serverCache.invalidateByTags("announcements");

  return true;
}
