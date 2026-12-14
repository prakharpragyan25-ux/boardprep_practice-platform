import {
  backendSupabaseConfigured,
  bearerToken,
  getSupabaseAdmin,
  HttpError,
  verifyStudentToken,
} from "../config/supabaseAdmin";
import { ok, fail, toResponse, type BackendRequest, type BackendResponse } from "./http";

/*
 * Rankings for a section (like 10-A) and for the whole class (all Class 10 sections).
 *
 *   points = average mock score (last 30 days, 0 to 100) + streak bonus
 *   streak bonus = 2 points for every day in a row, up to 20
 *
 * A "streak" is days in a row (ending today or yesterday, India time) with at least one
 * submitted mock test or Question of the Day answer. Students with no attempt in the last
 * 30 days are not ranked. The same points always give the same rank.
 */

export const STREAK_BONUS_PER_DAY = 2;
export const STREAK_BONUS_CAP = 20;
const AVG_WINDOW_DAYS = 30;
const STREAK_LOOKBACK_DAYS = 60;
const DAY = 86_400_000;
const IST_OFFSET = 5.5 * 60 * 60 * 1000;
const BOARD_SIZE = 20;

export type LeaderEntry = {
  rank: number;
  id: string;
  name: string;
  points: number;
  avg: number;
  streak: number;
  attempts: number;
  section: string;
  isMe: boolean;
};

export type LeaderboardData = {
  classLevel: 10 | 12;
  section: string;
  sections: string[];
  sectionBoard: LeaderEntry[];
  classBoard: LeaderEntry[];
  sectionSize: number;
  classSize: number;
  me: LeaderEntry | null;
  sectionRank: number | null;
  classRank: number | null;
  formula: { perDay: number; cap: number; windowDays: number };
};

type StudentRow = { id: string; full_name: string | null; class_level: number | null; section: string | null };
type AttemptRow = { student_id: string; percentage: number | string | null; submitted_at: string };
type DailyRow = { student_id: string; submitted_date: string };

const istDay = (t: number) => new Date(t + IST_OFFSET).toISOString().slice(0, 10);

/** Days in a row ending today or yesterday (India time) that appear in `days` (a set of YYYY-MM-DD). */
export function streakFromDays(days: Set<string>, now = Date.now()): number {
  let t = now;
  if (!days.has(istDay(t))) t -= DAY;
  let n = 0;
  while (days.has(istDay(t))) {
    n += 1;
    t -= DAY;
  }
  return n;
}

export const streakBonus = (streak: number) => Math.min(streak * STREAK_BONUS_PER_DAY, STREAK_BONUS_CAP);

/** "Asha Kumar" becomes "Asha K." for other students. */
export function shortName(full: string | null | undefined) {
  const parts = (full ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Student";
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

function rankEntries(entries: Omit<LeaderEntry, "rank">[]): LeaderEntry[] {
  const sorted = [...entries].sort(
    (a, b) => b.points - a.points || b.avg - a.avg || b.streak - a.streak || a.name.localeCompare(b.name)
  );
  let rank = 0;
  let prev: number | null = null;
  return sorted.map((e, i) => {
    if (prev === null || e.points !== prev) rank = i + 1;
    prev = e.points;
    return { ...e, rank };
  });
}

/** Top of the board, plus the viewer's own row if they are further down. */
function trim(board: LeaderEntry[], meId: string | null): LeaderEntry[] {
  const top = board.slice(0, BOARD_SIZE);
  const mine = meId ? board.find((e) => e.id === meId) : undefined;
  return mine && !top.includes(mine) ? [...top, mine] : top;
}

export function buildLeaderboard(
  students: StudentRow[],
  attempts: AttemptRow[],
  daily: DailyRow[],
  opts: { classLevel: 10 | 12; section: string; meId: string | null; fullNames: boolean },
  now = Date.now()
): LeaderboardData {
  const avgSince = now - AVG_WINDOW_DAYS * DAY;
  const level = students.filter((s) => (s.class_level ?? 10) === opts.classLevel);
  const secOf = (s: StudentRow) => (s.section ?? "A").trim().toUpperCase() || "A";

  const attemptsBy = new Map<string, AttemptRow[]>();
  for (const a of attempts) {
    const l = attemptsBy.get(a.student_id) ?? [];
    l.push(a);
    attemptsBy.set(a.student_id, l);
  }
  const dailyBy = new Map<string, DailyRow[]>();
  for (const d of daily) {
    const l = dailyBy.get(d.student_id) ?? [];
    l.push(d);
    dailyBy.set(d.student_id, l);
  }

  const rows: Omit<LeaderEntry, "rank">[] = [];
  for (const s of level) {
    const mine = attemptsBy.get(s.id) ?? [];
    const recent = mine.filter((a) => Date.parse(a.submitted_at) >= avgSince);
    if (recent.length === 0) continue;
    const days = new Set<string>();
    mine.forEach((a) => days.add(istDay(Date.parse(a.submitted_at))));
    (dailyBy.get(s.id) ?? []).forEach((d) => days.add(d.submitted_date.slice(0, 10)));
    const streak = streakFromDays(days, now);
    const avg = recent.reduce((t, a) => t + (Number(a.percentage) || 0), 0) / recent.length;
    const isMe = s.id === opts.meId;
    rows.push({
      id: s.id,
      name: opts.fullNames || isMe ? (s.full_name?.trim() || "Student") : shortName(s.full_name),
      points: Math.round(avg + streakBonus(streak)),
      avg: Math.round(avg),
      streak,
      attempts: recent.length,
      section: secOf(s),
      isMe,
    });
  }

  const classBoard = rankEntries(rows);
  const sectionBoard = rankEntries(rows.filter((r) => r.section === opts.section));
  const me = classBoard.find((e) => e.id === opts.meId) ?? null;
  const sections = [...new Set(level.map(secOf))].sort();

  return {
    classLevel: opts.classLevel,
    section: opts.section,
    sections,
    sectionBoard: trim(sectionBoard, opts.meId),
    classBoard: trim(classBoard, opts.meId),
    sectionSize: sectionBoard.length,
    classSize: classBoard.length,
    me,
    sectionRank: sectionBoard.find((e) => e.id === opts.meId)?.rank ?? null,
    classRank: me?.rank ?? null,
    formula: { perDay: STREAK_BONUS_PER_DAY, cap: STREAK_BONUS_CAP, windowDays: AVG_WINDOW_DAYS },
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-/i;

export async function handleLeaderboard(req: BackendRequest): Promise<BackendResponse> {
  try {
    if (req.method.toUpperCase() !== "GET") return fail(405, "Method not allowed.");
    const user = await verifyStudentToken(bearerToken(req.headers["authorization"]));
    if (!backendSupabaseConfigured) throw new HttpError(503, "Backend database is not configured.");
    const db = getSupabaseAdmin();
    const staff = user.role === "teacher" || user.role === "admin";

    // A real student always sees their own class and section. Staff (and the local test student) choose.
    let classLevel: 10 | 12 = req.query?.classLevel === "12" ? 12 : 10;
    let section = (req.query?.section ?? "").trim().toUpperCase();
    let meId: string | null = null;
    if (!staff && UUID.test(user.userId)) {
      const { data, error } = await db
        .from("profiles")
        .select("class_level, section")
        .eq("id", user.userId)
        .maybeSingle();
      if (error) throw new HttpError(500, `Could not read your profile: ${error.message}`);
      classLevel = data?.class_level === 12 ? 12 : 10;
      section = String(data?.section ?? "A").trim().toUpperCase() || "A";
      meId = user.userId;
    }

    const sinceDays = new Date(Date.now() - STREAK_LOOKBACK_DAYS * DAY);
    const [studentsRes, attemptsRes, dailyRes] = await Promise.all([
      db
        .from("profiles")
        .select("id, full_name, class_level, section")
        .eq("role", "student")
        .eq("is_suspended", false)
        .eq("class_level", classLevel)
        .limit(5000),
      db
        .from("test_attempts")
        .select("student_id, percentage, submitted_at")
        .gte("submitted_at", sinceDays.toISOString())
        .limit(30000),
      db
        .from("daily_attempts")
        .select("student_id, submitted_date")
        .gte("submitted_date", sinceDays.toISOString().slice(0, 10))
        .limit(30000),
    ]);
    for (const r of [studentsRes, attemptsRes, dailyRes]) {
      if (r.error) throw new HttpError(500, `Could not load rankings: ${r.error.message}`);
    }
    const students = (studentsRes.data ?? []) as StudentRow[];
    if (!section) section = (students[0]?.section ?? "A").trim().toUpperCase() || "A";

    return ok(
      buildLeaderboard(
        students,
        (attemptsRes.data ?? []) as AttemptRow[],
        (dailyRes.data ?? []) as DailyRow[],
        { classLevel, section, meId, fullNames: staff }
      )
    );
  } catch (err) {
    return toResponse(err);
  }
}
