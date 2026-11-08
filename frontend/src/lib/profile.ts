import { supabase, supabaseConfigured } from "./supabase";

/*
 * Saves the student's class (10 or 12) to their profile once Supabase is connected. The database only lets a
 * student change their own name and class, so this cannot touch anything else. Without Supabase it does nothing,
 * because the choice is already kept in this browser.
 */
export async function saveClassLevel(value: 10 | 12) {
  if (!supabaseConfigured) return;
  try {
    const sb = supabase();
    const { data } = await sb.auth.getSession();
    const id = data.session?.user.id;
    if (!id) return;
    await sb.from("profiles").update({ class_level: value }).eq("id", id);
  } catch {
    /* the choice still works in this browser; it syncs the next time it is changed */
  }
}

/**
 * Reads the student's `section` from `public.profiles` when Supabase is connected.
 * For students only (`subject` is ignored for students).
 */
export async function loadStudentSection(userId: string): Promise<string | null> {
  if (!supabaseConfigured || !userId || userId === "admin" || userId === "admin-key") return null;
  try {
    const sb = supabase();
    const { data } = await sb
      .from("profiles")
      .select("section, role")
      .eq("id", userId)
      .maybeSingle();
    if (!data || data.role === "teacher") return null;
    return data.section?.trim() || null;
  } catch {
    return null;
  }
}
