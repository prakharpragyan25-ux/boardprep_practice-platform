import test from "node:test";
import assert from "node:assert/strict";
import {
  matchesKeywords,
  scoreAttemptPure,
  scoreQuestionPure,
  validateSubmissionInput,
  type AnswerKeyRecord,
} from "../src/services/mockService";
import type { Question } from "../src/lib/types";

const sampleQuestions: Question[] = [
  {
    id: "10000000-0000-4000-8000-000000000101",
    classLevel: 10,
    subjectId: "maths-10",
    chapterId: "linear-equations",
    chapterName: "Linear equations",
    type: "mcq",
    text: "If 2x + 6 = 14, what is x?",
    marks: 1,
    options: ["3", "4", "5", "8"],
    sourceLabel: "verified-pyq",
  },
  {
    id: "10000000-0000-4000-8000-000000000206",
    classLevel: 10,
    subjectId: "science-10",
    chapterId: "light",
    chapterName: "Light, reflection and refraction",
    type: "short-answer",
    text: "State the law of reflection in one line.",
    marks: 2,
    options: [],
    sourceLabel: "verified-pyq",
  },
];

const answerKeys = new Map<string, AnswerKeyRecord>([
  [
    "10000000-0000-4000-8000-000000000101",
    {
      questionId: "10000000-0000-4000-8000-000000000101",
      correctOptionIndex: 1,
      keywords: [],
      sampleAnswer: null,
      explanation: "Subtract 6 from both sides to get 2x = 8, so x = 4.",
    },
  ],
  [
    "10000000-0000-4000-8000-000000000206",
    {
      questionId: "10000000-0000-4000-8000-000000000206",
      correctOptionIndex: null,
      keywords: ["angle of incidence", "angle of reflection"],
      sampleAnswer: "The angle of incidence is equal to the angle of reflection.",
      explanation: "Also, the incident ray, reflected ray and normal lie in the same plane.",
    },
  ],
]);

test("MCQ scoring accepts both option index and option text", () => {
  const q = sampleQuestions[0];
  const key = answerKeys.get(q.id);

  const byIndex = scoreQuestionPure(q, key, "1");
  assert.equal(byIndex.correct, true);
  assert.equal(byIndex.earned, 1);
  assert.equal(byIndex.given, "4");
  assert.equal(byIndex.expected, "4");

  const byText = scoreQuestionPure(q, key, "4");
  assert.equal(byText.correct, true);
  assert.equal(byText.earned, 1);

  const wrong = scoreQuestionPure(q, key, "0");
  assert.equal(wrong.correct, false);
  assert.equal(wrong.earned, 0);
  assert.equal(wrong.given, "3");
});

test("Short-answer keyword matching and full attempt topic breakdown", () => {
  assert.equal(
    matchesKeywords("The angle of incidence equals the angle of reflection.", [
      "angle of incidence",
      "angle of reflection",
    ]),
    true
  );
  assert.equal(matchesKeywords("Light bounces off mirrors", ["angle of incidence"]), false);

  const result = scoreAttemptPure(
    sampleQuestions,
    answerKeys,
    {
      "10000000-0000-4000-8000-000000000101": "1",
      "10000000-0000-4000-8000-000000000206": "Angle of incidence is equal to angle of reflection",
    },
    new Map([
      ["linear-equations", "Linear equations"],
      ["light", "Light, reflection and refraction"],
    ])
  );

  assert.equal(result.earned, 3);
  assert.equal(result.total, 3);
  assert.equal(result.percentage, 100);
  assert.equal(result.correct, 2);
  assert.equal(result.incorrect, 0);
  assert.equal(result.unanswered, 0);
  assert.equal(result.topics.length, 2);
});

test("validateSubmissionInput validates test UUID and answers map", () => {
  assert.equal(validateSubmissionInput({ testId: "not-a-uuid", answers: {} }).ok, false);
  assert.equal(
    validateSubmissionInput({
      testId: "11111111-1111-4111-8111-111111111101",
      answers: null,
    }).ok,
    false
  );
  const valid = validateSubmissionInput({
    testId: "11111111-1111-4111-8111-111111111101",
    answers: { q1: "1", q2: "Chlorophyll" },
  });
  assert.equal(valid.ok, true);
});
