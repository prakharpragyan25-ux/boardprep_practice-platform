import { TutorService } from "../services/tutorservice";

export type HttpResult = {
  status: number;
  body: Record<string, unknown>;
};

/**
 * Server-side function handler for the Ask AI tutor (GET history, POST ask question via Gemini, DELETE clear history).
 */
export async function handleTutorRequest(
  method: string,
  authHeader: string | null,
  payload?: Record<string, any>
): Promise<HttpResult> {
  try {
    if (method === "GET") {
      if (!authHeader) {
        return { status: 200, body: { messages: [] } };
      }
      const messages = await TutorService.getHistory(authHeader);
      return { status: 200, body: { messages } };
    }

    if (method === "POST") {
      const question = String(payload?.question ?? "");
      const classLevel =
        Number(payload?.classLevel) === 12
          ? 12
          : Number(payload?.classLevel) === 10
          ? 10
          : undefined;
      const reply = await TutorService.askQuestion(
        authHeader,
        question,
        classLevel
      );
      return { status: 200, body: reply };
    }

    if (method === "DELETE") {
      if (!authHeader) {
        return { status: 401, body: { error: "Missing authorization header" } };
      }
      await TutorService.clearHistory(authHeader);
      return { status: 200, body: { ok: true } };
    }

    return { status: 405, body: { error: "Method not allowed" } };
  } catch (err: any) {
    const msg = err?.message || "Internal server error";
    const status = /unauthorized/i.test(msg)
      ? 401
      : /wait \d+ seconds/i.test(msg)
      ? 429
      : /please enter/i.test(msg)
      ? 400
      : 500;
    return { status, body: { error: msg } };
  }
}