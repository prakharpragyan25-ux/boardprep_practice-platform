import { supabase, supabaseConfigured } from "./supabase";
import { getSession } from "./auth";

/*
 * Saves the student's class (10 or 12) to their profile once Supabase is connected.
 * Class checking and saving is ONLY done if role is student.
 * For teachers, class is null and never saved.
 */
export async function saveClassLevel(value: 10 | 12) {
  if (!supabaseConfigured) return;
  const session = getSession();
  if (session && session.role !== "student") return;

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
