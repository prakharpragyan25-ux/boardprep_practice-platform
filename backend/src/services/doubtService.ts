import { getSupabaseAdmin, HttpError } from "../config/supabaseAdmin";

export const DOUBT_MIN = 10;
export const DOUBT_MAX = 600;

export type DoubtStatus = "open" | "pending" | "answered" | "closed" | "resolved" | "discarded";

export type DoubtRecord = {
  id: string;
  studentId?: string;
  classLevel: 10 | 12;
  subjectId: string;
  text: string;
  status: DoubtStatus;
  answer: string | null;
  answeredBy: string | null;
  createdAt: number;
  answeredAt: number | null;
  student?: {
    name: string | null;
    email: string | null;
    regNo?: string | null;
    section?: string | null;
  };
};

export type DoubtInput = { classLevel: 10 | 12; subjectId: string; text: string };

/** Pure check of a new doubt. Returns the cleaned input or an error message. */
export function validateDoubtInput(raw: { classLevel?: unknown; subjectId?: unknown; text?: unknown }): { ok: true; value: DoubtInput } | { ok: false; error: string } {
  if (raw.classLevel !== 10 && raw.classLevel !== 12) return { ok: false, error: "Class must be 10 or 12." };
  if (typeof raw.subjectId !== "string" || raw.subjectId.trim() === "") return { ok: false, error: "Choose a subject." };
  if (typeof raw.text !== "string") return { ok: false, error: "Write your doubt." };
  const text = raw.text.trim();
  if (text.length < DOUBT_MIN) return { ok: false, error: `Write at least ${DOUBT_MIN} characters so a teacher can understand your doubt.` };
  if (text.length > DOUBT_MAX) return { ok: false, error: `Keep your doubt under ${DOUBT_MAX} characters.` };
  return { ok: true, value: { classLevel: raw.classLevel, subjectId: raw.subjectId.trim(), text } };
}

/** Pure check of a teacher's answer. */
export function validateAnswer(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== "string" || raw.trim() === "") return { ok: false, error: "Write an answer." };
  const answer = raw.trim();
  if (answer.length > 4000) return { ok: false, error: "Keep the answer under 4000 characters." };
  return { ok: true, value: answer };
}

type Row = {
  id: string;
  student_id?: string;
  class_level: 10 | 12;
  subject_id: string;
  text: string;
  status: DoubtStatus;
  answer: string | null;
  answered_by: string | null;
  created_at: string;
  answered_at: string | null;
};

export function toDoubtRecord(r: Row): DoubtRecord {
  return {
    id: r.id,
    studentId: r.student_id,
    classLevel: r.class_level,
    subjectId: r.subject_id,
    text: r.text,
    status: r.status,
    answer: r.answer,
    answeredBy: r.answered_by,
    createdAt: new Date(r.created_at).getTime(),
    answeredAt: r.answered_at ? new Date(r.answered_at).getTime() : null,
  };
}

const COLUMNS = "id, student_id, class_level, subject_id, text, status, answer, answered_by, created_at, answered_at";
const isUuid = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export async function listDoubts(studentId: string): Promise<DoubtRecord[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("doubts")
    .select(COLUMNS)
    .eq("student_id", studentId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data as Row[]).map(toDoubtRecord);
}

export async function createDoubt(studentId: string, input: DoubtInput): Promise<DoubtRecord[]> {
  const { error } = await getSupabaseAdmin()
    .from("doubts")
    .insert({ student_id: studentId, class_level: input.classLevel, subject_id: input.subjectId, text: input.text });
  if (error) {
    // 23503 = foreign key violation: the subject does not exist
    if (error.code === "23503") throw new HttpError(400, "That subject does not exist.");
    throw error;
  }
  return listDoubts(studentId);
}

export async function deleteDoubt(studentId: string, id: unknown): Promise<DoubtRecord[]> {
  if (!isUuid(id)) throw new HttpError(400, "Doubt id is not valid.");
  const { error } = await getSupabaseAdmin().from("doubts").delete().eq("id", id).eq("student_id", studentId);
  if (error) throw error;
  return listDoubts(studentId);
}

/** Admin/teacher only: answers a doubt and marks it resolved/answered/closed. */
export async function answerDoubt(
  adminId: string | null,
  id: unknown,
  answer: string,
  status: "answered" | "resolved" | "closed" = "resolved"
): Promise<DoubtRecord> {
  if (!isUuid(id)) throw new HttpError(400, "Doubt id is not valid.");
  const validAdminUuid = isUuid(adminId) ? adminId : null;
  const { data, error } = await getSupabaseAdmin()
    .from("doubts")
    .update({
      status,
      answer,
      answered_by: validAdminUuid,
      answered_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select(COLUMNS)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, "Doubt not found.");
  return toDoubtRecord(data as Row);
}

/** Admin/teacher only: discards an invalid/joke doubt. */
export async function discardDoubt(id: unknown): Promise<{ ok: true; id: string }> {
  if (!isUuid(id)) throw new HttpError(400, "Doubt id is not valid.");
  const { error } = await getSupabaseAdmin()
    .from("doubts")
    .update({ status: "discarded" })
    .eq("id", id);
  if (error) throw error;
  return { ok: true, id };
}

/** Lists doubts for teachers/admins, with optional active/unresolved filter and student metadata. */
export async function listAllDoubts(options?: { activeOnly?: boolean; classLevel?: number }): Promise<DoubtRecord[]> {
  const db = getSupabaseAdmin();
  let query = db.from("doubts").select(COLUMNS);

  if (options?.activeOnly) {
    query = query.in("status", ["open", "pending"]);
  }
  if (options?.classLevel) {
    query = query.eq("class_level", options.classLevel);
  }

  query = query.order("created_at", { ascending: true }).limit(200);
  const { data, error } = await query;
  if (error) throw error;
  const rows = (data ?? []) as Row[];
  const ids = [...new Set(rows.map((r) => r.student_id).filter(isUuid))];
  const { data: people } = ids.length
    ? await db.from("profiles").select("id, full_name, email, reg_no, section, class_level").in("id", ids)
    : { data: [] };
  const who = new Map(
    (people ?? []).map((p) => [
      p.id as string,
      {
        name: (p.full_name as string) || null,
        email: (p.email as string) || null,
        regNo: (p.reg_no as string) || null,
        section: (p.section as string) || null,
        classLevel: (p.class_level as number) || null,
      },
    ])
  );

  return rows.map((r) => {
    const rec = toDoubtRecord(r);
    const st = r.student_id ? who.get(r.student_id) : undefined;
    return {
      ...rec,
      student: st
        ? { name: st.name, email: st.email, regNo: st.regNo, section: st.section }
        : { name: null, email: null },
    };
  });
}

export class DoubtService {
  static async listStudentDoubts(studentId: string): Promise<DoubtRecord[]> {
    return listDoubts(studentId);
  }

  static async createDoubt(
    studentId: string,
    input: { classLevel?: any; subjectId?: any; text?: any; title?: any; description?: any; subject?: any }
  ): Promise<DoubtRecord[]> {
    const classLevel = Number(input.classLevel) === 12 ? 12 : 10;
    const subjectId = input.subjectId || input.subject || "maths-10";
    const text = input.text || [input.title, input.description].filter(Boolean).join(" - ");
    const parsed = validateDoubtInput({ classLevel, subjectId, text });
    if (!parsed.ok) throw new HttpError(400, parsed.error);
    return createDoubt(studentId, parsed.value);
  }

  static async deleteDoubt(studentId: string, doubtId: string): Promise<DoubtRecord[]> {
    return deleteDoubt(studentId, doubtId);
  }
}
