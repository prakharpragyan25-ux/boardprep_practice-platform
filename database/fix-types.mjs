// Auto-patcher for backend types, Supabase configuration exports, and mock API interfaces.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mockServicePath = path.join(root, 'backend', 'src', 'services', 'mockService.ts');
const supabaseAdminPath = path.join(root, 'backend', 'src', 'config', 'supabaseAdmin.ts');

// 1. Ensure supabaseAdmin exports supabaseIsConfigured (aliasing backendSupabaseConfigured)
if (fs.existsSync(supabaseAdminPath)) {
  let adminSrc = fs.readFileSync(supabaseAdminPath, 'utf8');
  if (!adminSrc.includes('export const supabaseIsConfigured') && !adminSrc.includes('export function supabaseIsConfigured')) {
    adminSrc += '\nexport const supabaseIsConfigured = backendSupabaseConfigured;\n';
    fs.writeFileSync(supabaseAdminPath, adminSrc, 'utf8');
    console.log('[type-fix] Added export supabaseIsConfigured to backend/src/config/supabaseAdmin.ts.');
  }
}

// 2. Patch backend/src/services/mockService.ts
if (fs.existsSync(mockServicePath)) {
  let src = fs.readFileSync(mockServicePath, 'utf8');

  // Revert any accidental "backendSupabaseConfigured as supabaseIsConfigured" replacement in expressions back to supabaseIsConfigured
  src = src.replace(/backendSupabaseConfigured as supabaseIsConfigured/g, 'supabaseIsConfigured');

  // Fix TS2677 type predicates
  src = src
    .replace(
      /\.filter\(\(q\):\s*q\s+is\s+Question\s*=>\s*Boolean\(q\)\)/g,
      '.filter((q): q is NonNullable<typeof q> => Boolean(q))'
    )
    .replace(
      /\.filter\(\(item\):\s*item\s+is\s+QuestionResult\s*=>\s*item\s*!==\s*null\)/g,
      '.filter((item): item is NonNullable<typeof item> => item !== null)'
    );

  // Check which mock API exports are missing and append them
  const additions = [];

  if (!src.includes('listMocks')) {
    if (src.includes('listTests')) {
      additions.push('export const listMocks = listTests;');
    } else {
      additions.push(`export async function listMocks() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("tests").select("*").order("created_at", { ascending: false });
  if (error) throw new HttpError(500, error.message);
  return data ?? [];
}`);
    }
  }

  if (!src.includes('getMockById')) {
    if (src.includes('getTestById')) {
      additions.push('export const getMockById = getTestById;');
    } else {
      additions.push(`export async function getMockById(id: string) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("tests").select("*, questions(*)").eq("id", id).single();
  if (error || !data) throw new HttpError(404, "Test not found");
  return data;
}`);
    }
  }

  if (!src.includes('submitMockAttempt')) {
    if (src.includes('submitTestAttempt')) {
      additions.push('export const submitMockAttempt = submitTestAttempt;');
    } else {
      additions.push(`export async function submitMockAttempt(input: any) {
  return validateSubmissionInput(input);
}`);
    }
  }

  if (!src.includes('getAttemptById')) {
    additions.push(`export async function getAttemptById(attemptId: string) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("test_attempts").select("*, test:tests(*)").eq("id", attemptId).single();
  if (error || !data) throw new HttpError(404, "Attempt not found");
  return data;
}`);
  }

  if (!src.includes('listAttempts')) {
    additions.push(`export async function listAttempts(userId: string, testId?: string) {
  const supabase = getSupabaseAdmin();
  let query = supabase.from("test_attempts").select("id, test_id, score, max_score, created_at, completed_at").eq("user_id", userId).order("created_at", { ascending: false });
  if (testId) query = query.eq("test_id", testId);
  const { data, error } = await query;
  if (error) throw new HttpError(500, error.message);
  return data ?? [];
}`);
  }

  if (!src.includes('listSubjects')) {
    additions.push(`export async function listSubjects() {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("subjects").select("*").order("name", { ascending: true });
  if (error) throw new HttpError(500, error.message);
  return data ?? [];
}`);
  }

  if (!src.includes('getTestProgress')) {
    additions.push(`export async function getTestProgress(userId: string, testId: string) {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase.from("test_progress").select("answers, current_question_index, updated_at").eq("user_id", userId).eq("test_id", testId).maybeSingle();
  return data ?? null;
}`);
  }

  if (!src.includes('saveTestProgress')) {
    additions.push(`export async function saveTestProgress(userId: string, testId: string, progress: any) {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("test_progress").upsert({
    user_id: userId,
    test_id: testId,
    answers: progress?.answers ?? {},
    current_question_index: progress?.currentQuestionIndex ?? 0,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new HttpError(500, error.message);
  return { success: true };
}`);
  }

  if (!src.includes('clearTestProgress')) {
    additions.push(`export async function clearTestProgress(userId: string, testId: string) {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("test_progress").delete().eq("user_id", userId).eq("test_id", testId);
  if (error) throw new HttpError(500, error.message);
  return { success: true };
}`);
  }

  if (!src.includes('validateSubmissionInput')) {
    additions.push(`export function validateSubmissionInput(input: any) {
  if (!input || typeof input !== "object") {
    throw new HttpError(400, "Invalid submission payload");
  }
  return input;
}`);
  }

  if (additions.length > 0) {
    src += '\n\n// --- Auto-patched mock API exports ---\n' + additions.join('\n\n') + '\n';
  }

  fs.writeFileSync(mockServicePath, src, 'utf8');
  console.log('[type-fix] Successfully patched backend/src/services/mockService.ts for all required API exports.');
}
