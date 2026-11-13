import { HttpError } from "../config/supabaseAdmin";
import { requireTeacherOrAdmin } from "./adminDoubts";
import {
  createAnnouncement,
  deleteAnnouncement,
  listActiveAnnouncements,
  listAllAnnouncements,
  updateAnnouncement,
  type AnnouncementInput,
} from "../services/announcementService";
import { asObject, fail, ok, okPrivateRead, okPublicRead, toResponse, type BackendRequest, type BackendResponse } from "./http";

export async function handleAnnouncements(req: BackendRequest): Promise<BackendResponse> {
  try {
    const method = req.method.toUpperCase();
    const body = asObject(req.body);

    switch (method) {
      case "GET": {
        const isAll = req.query?.all === "true" || req.query?.scope === "all";
        if (isAll) {
          await requireTeacherOrAdmin(req);
          const announcements = await listAllAnnouncements();
          return okPrivateRead({ announcements });
        }

        const classParam = req.query?.class;
        const announcements = await listActiveAnnouncements(classParam);
        return okPublicRead({ announcements });
      }

      case "POST": {
        const user = await requireTeacherOrAdmin(req);
        const title = typeof body.title === "string" ? body.title : "";
        const content = typeof body.content === "string" ? body.content : "";
        const priority = body.priority as any;
        const targetClasses = Array.isArray(body.targetClasses)
          ? body.targetClasses
          : Array.isArray(body.target_classes)
          ? body.target_classes
          : ["all"];
        const expiresAt = typeof body.expiresAt === "string" ? body.expiresAt : typeof body.expires_at === "string" ? body.expires_at : null;
        const isPinned = Boolean(body.isPinned ?? body.is_pinned);
        const isActive = body.isActive !== false && body.is_active !== false;
        const authorName = typeof body.authorName === "string" ? body.authorName : typeof body.author_name === "string" ? body.author_name : "Teacher";

        const input: AnnouncementInput = {
          title,
          content,
          priority,
          targetClasses,
          expiresAt,
          isPinned,
          isActive,
          authorName,
        };

        const announcement = await createAnnouncement(user.userId ?? "admin", authorName, input);
        const announcements = await listAllAnnouncements();
        return ok({ announcement, announcements }, 201);
      }

      case "PATCH": {
        await requireTeacherOrAdmin(req);
        const id = typeof body.id === "string" ? body.id.trim() : "";
        if (!id) return fail(400, "Announcement id is required.");

        const updates: Partial<AnnouncementInput> = {};
        if (body.title !== undefined) updates.title = String(body.title);
        if (body.content !== undefined) updates.content = String(body.content);
        if (body.priority !== undefined) updates.priority = body.priority as any;
        if (body.targetClasses !== undefined) updates.targetClasses = body.targetClasses as string[];
        if (body.target_classes !== undefined) updates.targetClasses = body.target_classes as string[];
        if (body.expiresAt !== undefined) updates.expiresAt = body.expiresAt as string;
        if (body.expires_at !== undefined) updates.expiresAt = body.expires_at as string;
        if (body.isPinned !== undefined) updates.isPinned = Boolean(body.isPinned);
        if (body.is_pinned !== undefined) updates.isPinned = Boolean(body.is_pinned);
        if (body.isActive !== undefined) updates.isActive = Boolean(body.isActive);
        if (body.is_active !== undefined) updates.isActive = Boolean(body.is_active);

        const announcement = await updateAnnouncement(id, updates);
        const announcements = await listAllAnnouncements();
        return ok({ announcement, announcements });
      }

      case "DELETE": {
        await requireTeacherOrAdmin(req);
        const id = typeof body.id === "string" ? body.id.trim() : typeof req.query?.id === "string" ? req.query.id.trim() : "";
        if (!id) return fail(400, "Announcement id is required.");

        await deleteAnnouncement(id);
        const announcements = await listAllAnnouncements();
        return ok({ ok: true, announcements });
      }

      default:
        return fail(405, "Method not allowed.");
    }
  } catch (err) {
    return toResponse(err);
  }
}
