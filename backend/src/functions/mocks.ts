import {
  clearTestProgress,
  getAttemptById,
  getMockById,
  getTestProgress,
  listAttempts,
  listMocks,
  listSubjects,
  saveTestProgress,
  submitMockAttempt,
  validateSubmissionInput,
} from "../services/mockService";
import {
  asObject,
  authenticate,
  fail,
  ok,
  toResponse,
  type BackendRequest,
  type BackendResponse,
} from "./http";

/**
 * GET /api/mocks
 * Lists published mock and revision tests from the database (plus syllabus subjects/chapters).
 */
export async function handleMocks(req: BackendRequest): Promise<BackendResponse> {
  try {
    if (req.method !== "GET") return fail(405, "Method not allowed.");

    const rawClass = req.query?.classLevel ? Number(req.query.classLevel) : undefined;
    const classLevel = rawClass === 10 || rawClass === 12 ? rawClass : undefined;
    const rawType = req.query?.type;
    const type = rawType === "mock" || rawType === "revision" ? rawType : undefined;
    const subjectId = req.query?.subjectId?.trim() || undefined;

    const [tests, subjects] = await Promise.all([
      listMocks({ classLevel, type, subjectId }),
      listSubjects(),
    ]);

    return ok({ tests, subjects });
  } catch (err) {
    return toResponse(err);
  }
}

/**
 * GET /api/mocks/[testId]
 * Fetches a single test with its ordered public questions (without answer keys).
 */
export async function handleMockById(req: BackendRequest, testIdParam?: string): Promise<BackendResponse> {
  try {
    if (req.method !== "GET") return fail(405, "Method not allowed.");
    const testId = (testIdParam ?? req.query?.testId)?.trim();
    if (!testId) return fail(400, "Test ID is required.");
    const test = await getMockById(testId);
    return ok({ test });
  } catch (err) {
    return toResponse(err);
  }
}

/**
 * POST /api/mocks/[testId]/submit
 * Scores a student's test submission on the server and saves the attempt & answers to the database.
 */
export async function handleMockSubmit(req: BackendRequest, testIdParam?: string): Promise<BackendResponse> {
  try {
    if (req.method !== "POST") return fail(405, "Method not allowed.");
    const user = await authenticate(req);
    const body = asObject(req.body);
    const parsed = validateSubmissionInput({
      testId: testIdParam ?? body.testId,
      answers: body.answers,
    });
    if (!parsed.ok) return fail(400, parsed.error);

    const attempt = await submitMockAttempt(user.userId, parsed.testId, parsed.answers);
    return ok({ attempt }, 201);
  } catch (err) {
    return toResponse(err);
  }
}

/**
 * GET / POST /api/results
 * GET lists all submitted test attempts for the signed-in student.
 * POST scores and records a new test attempt (`{ testId, answers }`).
 */
export async function handleResults(req: BackendRequest): Promise<BackendResponse> {
  try {
    const user = await authenticate(req);

    if (req.method === "GET") {
      const attempts = await listAttempts(user.userId);
      return ok({ attempts });
    }

    if (req.method === "POST") {
      const body = asObject(req.body);
      const parsed = validateSubmissionInput({
        testId: body.testId,
        answers: body.answers,
      });
      if (!parsed.ok) return fail(400, parsed.error);
      const attempt = await submitMockAttempt(user.userId, parsed.testId, parsed.answers);
      return ok({ attempt }, 201);
    }

    return fail(405, "Method not allowed.");
  } catch (err) {
    return toResponse(err);
  }
}

/**
 * GET /api/results/[attemptId]
 * Fetches a single submitted test attempt and its detailed per-question breakdown.
 */
export async function handleResultById(req: BackendRequest, attemptIdParam?: string): Promise<BackendResponse> {
  try {
    if (req.method !== "GET") return fail(405, "Method not allowed.");
    const user = await authenticate(req);
    const attemptId = (attemptIdParam ?? req.query?.attemptId)?.trim();
    if (!attemptId) return fail(400, "Attempt ID is required.");
    const attempt = await getAttemptById(user.userId, attemptId, user.role === "admin");
    return ok({ attempt });
  } catch (err) {
    return toResponse(err);
  }
}

/**
 * GET / PUT / POST / DELETE /api/mocks/progress
 * Manages in-progress test state in `public.test_progress`.
 */
export async function handleMockProgress(req: BackendRequest): Promise<BackendResponse> {
  try {
    const user = await authenticate(req);

    switch (req.method) {
      case "GET": {
        const testId = req.query?.testId?.trim();
        if (!testId) return fail(400, "Test ID is required.");
        const progress = await getTestProgress(user.userId, testId);
        return ok({ progress });
      }
      case "PUT":
      case "POST": {
        const body = asObject(req.body);
        const rawTestId = typeof body.testId === "string" ? body.testId : req.query?.testId;
        const testId = rawTestId?.trim();
        if (!testId) return fail(400, "Test ID is required.");
        const progress = await saveTestProgress(user.userId, testId, body);
        return ok({ progress });
      }
      case "DELETE": {
        const body = asObject(req.body);
        const rawTestId = req.query?.testId ?? (typeof body.testId === "string" ? body.testId : undefined);
        const testId = rawTestId?.trim();
        if (!testId) return fail(400, "Test ID is required.");
        await clearTestProgress(user.userId, testId);
        return ok({ ok: true });
      }
      default:
        return fail(405, "Method not allowed.");
    }
  } catch (err) {
    return toResponse(err);
  }
}
