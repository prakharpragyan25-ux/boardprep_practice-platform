import { apiCall, getAccessToken } from "./apiAuth";

export type AnnouncementPriority = "low" | "normal" | "urgent";

export type Announcement = {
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

type ListResponse = {
  announcements: Announcement[];
  announcement?: Announcement;
};

/** Load active announcements for student view (filtered by class level) */
export async function loadStudentAnnouncements(classLevel?: number | string): Promise<Announcement[]> {
  const token = await getAccessToken();
  try {
    const url = classLevel ? `/api/announcements?class=${encodeURIComponent(classLevel)}` : "/api/announcements";
    const res = await apiCall<ListResponse>(url, token);
    return res && Array.isArray(res.announcements) ? res.announcements : [];
  } catch (err) {
    console.error("loadStudentAnnouncements error:", err);
    return [];
  }
}

/** Load all announcements for teacher/admin management view */
export async function loadAllAnnouncements(): Promise<Announcement[]> {
  const token = await getAccessToken();
  try {
    const res = await apiCall<ListResponse>("/api/announcements?all=true", token);
    return res && Array.isArray(res.announcements) ? res.announcements : [];
  } catch (err) {
    console.error("loadAllAnnouncements error:", err);
    return [];
  }
}

/** Create a new announcement in Supabase */
export async function createAnnouncementAction(
  input: AnnouncementInput
): Promise<{ ok: boolean; announcement?: Announcement; announcements?: Announcement[]; error?: string }> {
  const token = await getAccessToken();
  try {
    const res = await apiCall<ListResponse>("/api/announcements", token, {
      method: "POST",
      body: input,
    });
    return { ok: true, announcement: res?.announcement, announcements: res?.announcements };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to create announcement." };
  }
}

/** Update an announcement (toggle pin, active status, edit content) */
export async function updateAnnouncementAction(
  id: string,
  updates: Partial<AnnouncementInput>
): Promise<{ ok: boolean; announcement?: Announcement; announcements?: Announcement[]; error?: string }> {
  const token = await getAccessToken();
  try {
    const res = await apiCall<ListResponse>("/api/announcements", token, {
      method: "PATCH",
      body: { id, ...updates },
    });
    return { ok: true, announcement: res?.announcement, announcements: res?.announcements };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to update announcement." };
  }
}

/** Delete an announcement */
export async function deleteAnnouncementAction(
  id: string
): Promise<{ ok: boolean; announcements?: Announcement[]; error?: string }> {
  const token = await getAccessToken();
  try {
    const res = await apiCall<ListResponse>("/api/announcements", token, {
      method: "DELETE",
      body: { id },
    });
    return { ok: true, announcements: res?.announcements };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Failed to delete announcement." };
  }
}
