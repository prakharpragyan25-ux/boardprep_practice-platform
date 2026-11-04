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
