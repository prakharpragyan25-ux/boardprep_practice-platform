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
 * Loads environment variables from the repository root directory's `.env` file
 * without overwriting non-empty variables already provided by the host (e.g. Railway).
 */
export function ensureRootEnvLoaded(): void {
  if (loaded) return;
  loaded = true;

  try {
    const cwd = process.cwd();
    const isInsideWebapp = path.basename(cwd) === "webapp";
    const rootDir = isInsideWebapp ? path.resolve(cwd, "..") : cwd;

    const rootEnvPath = path.join(/*turbopackIgnore: true*/ rootDir, ".env");
    if (fs.existsSync(/*turbopackIgnore: true*/ rootEnvPath)) {
      const parsed = parseEnvContent(
        fs.readFileSync(/*turbopackIgnore: true*/ rootEnvPath, "utf8")
      );
      for (const [key, value] of Object.entries(parsed)) {
        if (value !== "" && (process.env[key] === undefined || process.env[key] === "")) {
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
