export type DemoRole = "student" | "teacher";

export type DemoSession = {
  userId: string;
  role: DemoRole;
  displayName: string;
  email: string;
};

export type QuestionType = "mcq" | "short-answer";

export type Question = {
  id: string;
  classLevel: 10 | 12;
  subjectId: string;
  chapterId: string;
  type: QuestionType;
  text: string;
  marks: number;
  options?: string[];
  correctOptionIndex?: number;
  /** Short answers: all of these words or phrases must appear (simulated check). */
  keywords?: string[];
  sampleAnswer?: string;
  explanation?: string;
  sourceYear?: number;
  sourceLabel: "verified-pyq" | "sample" | "teacher";
};

export type Chapter = { id: string; name: string };

export type Subject = {
  id: string;
  classLevel: 10 | 12;
  name: string;
  chapters: Chapter[];
};

export type Test = {
  id: string;
  title: string;
  classLevel: 10 | 12;
  subjectId: string;
  type: "mock" | "revision";
  durationMinutes: number;
  questionIds: string[];
  /** Marks for this test only, by question id. Falls back to the question's own marks. */
  marks?: Record<string, number>;
};

export type QuestionResult = {
  questionId: string;
  answered: boolean;
  correct: boolean;
  earned: number;
  marks: number;
  given: string;
  expected: string;
  simulated: boolean;
};

export type TopicResult = {
  chapterId: string;
  name: string;
  earned: number;
  total: number;
  percentage: number;
};

export type ScoreResult = {
  earned: number;
  total: number;
  percentage: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  items: QuestionResult[];
  topics: TopicResult[];
};

export type Attempt = {
  id: string;
  testId: string;
  answers: Record<string, string>;
  result: ScoreResult;
  submittedAt: string;
};
