import { startServerSyncDaemon } from "./lib/serverWarmup";

/**
 * Next.js Server Instrumentation Hook:
 * Automatically starts the background database sync and cache pre-warming daemon
 * when the backend Node.js server starts up.
 */
export async function register() {
  startServerSyncDaemon();
}
