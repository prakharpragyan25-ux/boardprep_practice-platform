/**
 * Next.js Server Instrumentation Hook:
 * Ensures root .env variables are loaded into process.env and starts the background
 * database sync and cache pre-warming daemon when the unified Node.js server starts up.
 * Guarded by `process.env.NEXT_RUNTIME === "nodejs"` with dynamic import so Edge
 * runtime compilation never bundles Node-only modules (`node:fs`, `node:crypto`, `process.cwd`).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureRootEnvLoaded } = await import("./config/rootEnv");
    ensureRootEnvLoaded();
    const { startServerSyncDaemon } = await import("./lib/serverWarmup");
    startServerSyncDaemon();
  }
}
