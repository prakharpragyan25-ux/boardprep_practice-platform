import fs from "node:fs";
import path from "node:path";

let loaded = false;

export function parseEnvContent(content: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const cleaned = line.startsWith("export ") ? line.slice(7).trim() : line;
    const eqIdx = cleaned.indexOf("=");
    if (eqIdx === -1) continue;
    const key = cleaned.slice(0, eqIdx).trim();
    let val = cleaned.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    } else {
      const commentIdx = val.indexOf(" #");
      if (commentIdx !== -1) val = val.slice(0, commentIdx).trim();
    }
    if (key) out[key] = val;
  }
  return out;
}

/**
 * If `webapp/.env.local` does not exist, loads environment variables from the
 * main (repository root) directory's `.env` (and `.env.local` if present).
 */
export function ensureRootEnvLoaded(): void {
  if (loaded) return;
  loaded = true;

  try {
    const cwd = process.cwd();
    const isInsideWebapp = path.basename(cwd) === "webapp";
    const webappDir = isInsideWebapp ? cwd : path.join(cwd, "webapp");
    const rootDir = isInsideWebapp ? path.resolve(cwd, "..") : cwd;

    const webappEnvLocal = path.join(webappDir, ".env.local");
    if (fs.existsSync(webappEnvLocal)) {
      return;
    }

    for (const fileName of [".env", ".env.local"]) {
      const rootEnvPath = path.join(/*turbopackIgnore: true*/ rootDir, fileName);
      if (!fs.existsSync(/*turbopackIgnore: true*/ rootEnvPath)) continue;
      const parsed = parseEnvContent(
        fs.readFileSync(/*turbopackIgnore: true*/ rootEnvPath, "utf8")
      );
      for (const [key, value] of Object.entries(parsed)) {
        if (process.env[key] === undefined || process.env[key] === "") {
          process.env[key] = value;
        }
      }
    }

    if (!process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_URL) {
      process.env.NEXT_PUBLIC_SUPABASE_URL = process.env.SUPABASE_URL;
    }
    if (!process.env.SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      process.env.SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
    }
  } catch {
    // Ignore filesystem errors in restricted environments
  }
}

ensureRootEnvLoaded();
