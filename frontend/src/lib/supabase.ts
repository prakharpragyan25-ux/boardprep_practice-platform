import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/*
 * The one place the app talks to Supabase client-side.
 * Only the public URL and the `anon` key are used here.
 * The `service_role` key must never appear anywhere in frontend/.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabaseConfigured = url !== "" && anonKey !== "";

let clientInstance: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  if (!supabaseConfigured) {
    throw new Error(
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to frontend/.env.local (copy frontend/.env.example)."
    );
  }
  clientInstance ??= createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
  return clientInstance;
}

// Function callable as supabase()
function supabaseFn(): SupabaseClient {
  return getClient();
}

// Proxy allowing both `supabase()` AND `supabase.auth`, `supabase.from()`, etc.
export const supabase = new Proxy(supabaseFn, {
  get(_target, prop) {
    // React and the bundler peek at exports (for example "$$typeof"); never throw for that when Supabase is not set up
    if (!supabaseConfigured) return undefined;
    const instance = getClient();
    const value = (instance as any)[prop];
    return typeof value === "function" ? value.bind(instance) : value;
  },
}) as unknown as (() => SupabaseClient) & SupabaseClient;

export default supabase;