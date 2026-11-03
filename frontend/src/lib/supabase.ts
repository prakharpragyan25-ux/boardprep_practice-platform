import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/*
 * The one place the app talks to Supabase. Only the public URL and the `anon` key are used here.
 * The `service_role` key must never appear anywhere in frontend/. See docs/security.md.
 *
 * When the two variables are missing, supabaseConfigured is false and the app runs on its demo code,
 * so it still starts for someone who has not set Supabase up yet.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabaseConfigured = url !== "" && anonKey !== "";

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!supabaseConfigured) throw new Error("Supabase is not configured. Add the two variables to frontend/.env.local.");
  client ??= createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });
  return client;
}
