import type { Question, Subject, Test } from "@/lib/types";

/*
 * Sample content for development. Every question here is labelled "sample".
 * It is replaced by data from the database once Supabase is connected.
 */

export const subjects: Subject[] = [
  {
    id: "maths-10",
    classLevel: 10,
    name: "Maths",
    chapters: [
      { id: "linear-equations", name: "Linear equations" },
      { id: "arithmetic-progressions", name: "Arithmetic progressions" },
      { id: "quadratic-equations", name: "Quadratic equations" },
    ],
  },
  {
    id: "science-10",
    classLevel: 10,
    name: "Science",
    chapters: [
      { id: "life-processes", name: "Life processes" },
      { id: "light", name: "Light, reflection and refraction" },
    ],
  },
  {
    id: "maths-12",
    classLevel: 12,
    name: "Maths",
    chapters: [
      { id: "relations-functions", name: "Relations and functions" },
      { id: "matrices", name: "Matrices" },
    ],
  },
  {
    id: "physics-12",
    classLevel: 12,
    name: "Physics",
    chapters: [
      { id: "electric-charges-fields", name: "Electric charges and fields" },
      { id: "current-electricity", name: "Current electricity" },
    ],
  },
  {
    id: "chemistry-12",
    classLevel: 12,
    name: "Chemistry",
    chapters: [
      { id: "solutions", name: "Solutions" },
      { id: "electrochemistry", name: "Electrochemistry" },
    ],
  },
];

const base = { classLevel: 10 as const, sourceLabel: "sample" as const };

export const questions: Question[] = [
  {
    ...base,
    id: "m1",
    subjectId: "maths-10",
    chapterId: "linear-equations",
    type: "mcq",
    text: "If 2x + 6 = 14, what is x?",
    marks: 1,
    options: ["3", "4", "5", "8"],
    correctOptionIndex: 1,
    explanation: "Subtract 6 from both sides to get 2x = 8, so x = 4.",
  },
  {
    ...base,
    id: "m2",
    subjectId: "maths-10",
    chapterId: "linear-equations",
    type: "mcq",
    text: "If 3x - 5 = 16, what is x?",
    marks: 1,
    options: ["5", "6", "7", "8"],
    correctOptionIndex: 2,
    explanation: "Add 5 to both sides to get 3x = 21, so x = 7.",
  },
  {
    ...base,
    id: "m3",
    subjectId: "maths-10",
    chapterId: "arithmetic-progressions",
    type: "mcq",
    text: "The sum of the first 10 terms of the AP 2, 5, 8, 11, ... is",
    marks: 2,
    options: ["155", "145", "135", "165"],
    correctOptionIndex: 0,
    explanation: "Sn = n/2 x (2a + (n - 1)d) = 5 x (4 + 27) = 155.",
  },
  {
    ...base,
    id: "m4",
    subjectId: "maths-10",
    chapterId: "arithmetic-progressions",
    type: "mcq",
    text: "What is the 10th term of the AP 3, 7, 11, ...?",
    marks: 1,
    options: ["36", "39", "43", "40"],
    correctOptionIndex: 1,
    explanation: "an = a + (n - 1)d = 3 + 9 x 4 = 39.",
  },
  {
    ...base,
    id: "m5",
    subjectId: "maths-10",
    chapterId: "quadratic-equations",
    type: "mcq",
    text: "What are the roots of x^2 - 5x + 6 = 0?",
    marks: 2,
    options: ["2 and 3", "-2 and -3", "1 and 6", "-1 and -6"],
    correctOptionIndex: 0,
    explanation: "Factorise as (x - 2)(x - 3) = 0, so x = 2 or x = 3.",
  },
  {
    ...base,
    id: "m6",
    subjectId: "maths-10",
    chapterId: "quadratic-equations",
    type: "mcq",
    text: "What is the discriminant of x^2 + 4x + 4 = 0?",
    marks: 1,
    options: ["0", "4", "8", "16"],
    correctOptionIndex: 0,
    explanation: "b^2 - 4ac = 16 - 16 = 0, so the roots are equal.",
  },
  {
    ...base,
    id: "s1",
    subjectId: "science-10",
    chapterId: "life-processes",
    type: "mcq",
    text: "Which process do plants use to make food using sunlight?",
    marks: 1,
    options: ["Photosynthesis", "Respiration", "Transpiration", "Digestion"],
    correctOptionIndex: 0,
    explanation: "In photosynthesis, plants turn carbon dioxide and water into glucose using light.",
  },
  {
    ...base,
    id: "s2",
    subjectId: "science-10",
    chapterId: "life-processes",
    type: "mcq",
    text: "In humans, which organ absorbs most of the digested food?",
    marks: 1,
    options: ["Stomach", "Small intestine", "Large intestine", "Liver"],
    correctOptionIndex: 1,
    explanation: "The small intestine has villi that absorb digested food into the blood.",
  },
  {
    ...base,
    id: "s3",
    subjectId: "science-10",
    chapterId: "life-processes",
    type: "short-answer",
    text: "Name the green pigment in plants that captures sunlight.",
    marks: 2,
    keywords: ["chlorophyll"],
    sampleAnswer: "Chlorophyll",
    explanation: "Chlorophyll in the chloroplasts absorbs light energy for photosynthesis.",
  },
  {
    ...base,
    id: "s4",
    subjectId: "science-10",
    chapterId: "light",
    type: "mcq",
    text: "According to the law of reflection, the angle of incidence is equal to the angle of",
    marks: 1,
    options: ["Reflection", "Refraction", "Deviation", "Emergence"],
    correctOptionIndex: 0,
    explanation: "The angle of incidence always equals the angle of reflection.",
  },
  {
    ...base,
    id: "s5",
    subjectId: "science-10",
    chapterId: "light",
    type: "mcq",
    text: "What is the SI unit of the power of a lens?",
    marks: 1,
    options: ["Metre", "Dioptre", "Watt", "Newton"],
    correctOptionIndex: 1,
    explanation: "Power is the reciprocal of focal length in metres, measured in dioptres.",
  },
  {
    ...base,
    id: "s6",
    subjectId: "science-10",
    chapterId: "light",
    type: "short-answer",
    text: "State the law of reflection in one line.",
    marks: 2,
    keywords: ["angle of incidence", "angle of reflection"],
    sampleAnswer: "The angle of incidence is equal to the angle of reflection.",
    explanation: "Also, the incident ray, reflected ray and normal lie in the same plane.",
  },
];

export const tests: Test[] = [
  {
    id: "mock-maths-1",
    title: "Maths mock test 1",
    classLevel: 10,
    subjectId: "maths-10",
    type: "mock",
    durationMinutes: 15,
    questionIds: ["m1", "m2", "m3", "m4", "m5", "m6"],
  },
  {
    id: "mock-science-1",
    title: "Science mock test 1",
    classLevel: 10,
    subjectId: "science-10",
    type: "mock",
    durationMinutes: 15,
    questionIds: ["s1", "s2", "s3", "s4", "s5", "s6"],
  },
];

export const questionById = (id: string) => questions.find((q) => q.id === id);
export const testById = (id: string) => tests.find((t) => t.id === id);
export const subjectById = (id: string) => subjects.find((s) => s.id === id);
export const chapterName = (chapterId: string) =>
  subjects.flatMap((s) => s.chapters).find((c) => c.id === chapterId)?.name ?? chapterId;
export const testMarks = (test: Test) =>
  test.questionIds.reduce((sum, id) => sum + (questionById(id)?.marks ?? 0), 0);
