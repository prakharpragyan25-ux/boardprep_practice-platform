import test from "node:test";
import assert from "node:assert/strict";
import { validateDoubtInput, validateAnswer, toDoubtRecord, DOUBT_MAX } from "../src/services/doubtService.ts";
import { answerFromSyllabus, findMatches, formatSteps, parseCommand, starterQuestions } from "../src/services/syllabusMatcher.ts";
import { rateLimitWaitSeconds, validateQuestion, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS } from "../src/services/tutorService.ts";
import { bearerToken } from "../src/config/supabaseAdmin.ts";

test("doubt validation: whitespace does not count towards the minimum", () => {
  assert.equal(validateDoubtInput({ classLevel: 10, subjectId: "maths-10", text: "   too short   " }).ok, false);
});

test("doubt validation: exact bounds", () => {
  const base = { classLevel: 12 as const, subjectId: "maths-12" };
  assert.equal(validateDoubtInput({ ...base, text: "a".repeat(10) }).ok, true);
  assert.equal(validateDoubtInput({ ...base, text: "a".repeat(9) }).ok, false);
  assert.equal(validateDoubtInput({ ...base, text: "a".repeat(DOUBT_MAX) }).ok, true);
  assert.equal(validateDoubtInput({ ...base, text: "a".repeat(DOUBT_MAX + 1) }).ok, false);
  assert.equal(validateDoubtInput({ classLevel: 11, subjectId: "x", text: "a".repeat(20) }).ok, false);
  assert.equal(validateDoubtInput({ classLevel: 10, subjectId: " ", text: "a".repeat(20) }).ok, false);
  assert.equal(validateDoubtInput({ classLevel: 10, subjectId: "maths-10", text: 42 }).ok, false);
  const good = validateDoubtInput({ classLevel: 10, subjectId: " maths-10 ", text: "  How do I solve this?  " });
  assert.ok(good.ok && good.value.text === "How do I solve this?" && good.value.subjectId === "maths-10");
});

test("answer validation", () => {
  assert.equal(validateAnswer("  ").ok, false);
  assert.equal(validateAnswer(undefined).ok, false);
  assert.deepEqual(validateAnswer(" Use the formula. "), { ok: true, value: "Use the formula." });
});

test("row maps to the DoubtRecord shape", () => {
  const r = toDoubtRecord({ id: "i", student_id: "s-123", class_level: 10, subject_id: "maths-10", text: "t", status: "answered", answer: "a", answered_by: "u", created_at: "2026-01-01T00:00:00Z", answered_at: "2026-01-02T00:00:00Z" });
  assert.equal(r.createdAt, Date.parse("2026-01-01T00:00:00Z"));
  assert.equal(r.answeredAt, Date.parse("2026-01-02T00:00:00Z"));
  assert.equal(r.status, "answered");
  assert.equal(r.studentId, "s-123");
});

test("row maps with resolved or discarded status", () => {
  const r = toDoubtRecord({ id: "i2", student_id: "s-456", class_level: 10, subject_id: "maths-10", text: "t", status: "resolved", answer: "Done", answered_by: "u", created_at: "2026-01-01T00:00:00Z", answered_at: "2026-01-02T00:00:00Z" });
  assert.equal(r.status, "resolved");
  assert.equal(r.answer, "Done");
});

test("syllabus matching finds the right sample question and stays within the class", () => {
  const hit = answerFromSyllabus("If 2x + 6 = 14, what is x?", 10);
  assert.equal(hit.matched, true);
  assert.match(hit.text, /x = 4/);
  assert.equal(findMatches("If 2x + 6 = 14, what is x?", 12).length, 0);
  const miss = answerFromSyllabus("Who won the cricket world cup", 10);
  assert.equal(miss.matched, false);
  assert.match(miss.text, /will not guess/);
});

test("/steps and /explain commands", () => {
  assert.deepEqual(parseCommand("/steps If 2x + 6 = 14, what is x?"), { command: "steps", question: "If 2x + 6 = 14, what is x?" });
  assert.deepEqual(parseCommand("/EXPLAIN  why"), { command: "explain", question: "why" });
  assert.deepEqual(parseCommand("plain question"), { command: null, question: "plain question" });
  assert.equal(parseCommand("/stepsfoo bar").command, null);

  assert.equal(formatSteps("First do this. Then do that."), "Step 1: First do this.\nStep 2: Then do that.");
  const steps = answerFromSyllabus("If 2x + 6 = 14, what is x?", 10, "steps");
  assert.match(steps.text, /^Step 1: /);
  const explain = answerFromSyllabus("If 2x + 6 = 14, what is x?", 10, "explain");
  assert.match(explain.text, /^In simple words: /);
});

test("starter questions: three for each class that has content", () => {
  assert.equal(starterQuestions(10).length, 3);
});

test("rate limit: 15 questions per 10 minutes", () => {
  const now = 1_000_000_000;
  const at = (agoSec: number[]) => agoSec.map((s) => now - s * 1000);
  assert.equal(rateLimitWaitSeconds([], now), 0);
  assert.equal(rateLimitWaitSeconds(at(Array.from({ length: RATE_LIMIT_MAX - 1 }, (_, i) => i + 1)), now), 0);
  // 15 inside the window: blocked until the oldest leaves it
  const full = at(Array.from({ length: RATE_LIMIT_MAX }, (_, i) => 60 + i)); // oldest is 74 s ago
  assert.equal(rateLimitWaitSeconds(full, now), RATE_LIMIT_WINDOW_MS / 1000 - 74);
  // questions older than the window do not count
  const old = at(Array.from({ length: 30 }, () => RATE_LIMIT_WINDOW_MS / 1000 + 5));
  assert.equal(rateLimitWaitSeconds(old, now), 0);
  // 20 recent: the 6th-newest... must wait for enough to expire to get under the limit
  const many = at(Array.from({ length: 20 }, (_, i) => 10 + i * 20));
  assert.ok(rateLimitWaitSeconds(many, now) > 0);
});

test("question validation", () => {
  assert.equal(validateQuestion({ question: "hi", classLevel: 10 }).ok, false);
  assert.equal(validateQuestion({ question: "/steps ", classLevel: 10 }).ok, false);
  assert.equal(validateQuestion({ question: "what is x", classLevel: 9 }).ok, false);
  assert.equal(validateQuestion({ question: "a".repeat(501), classLevel: 10 }).ok, false);
  const v = validateQuestion({ question: "/steps solve 2x + 6 = 14", classLevel: 10 });
  assert.ok(v.ok && v.command === "steps" && v.question === "solve 2x + 6 = 14");
});

test("bearer token parsing", () => {
  assert.equal(bearerToken("Bearer abc.def"), "abc.def");
  assert.equal(bearerToken("bearer  abc"), "abc");
  assert.equal(bearerToken("Basic abc"), null);
  assert.equal(bearerToken(undefined), null);
});
