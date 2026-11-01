/*
 * Fictional class data for the teacher dashboard, clearly labelled as sample data.
 * Replaced by real results (aggregate views in the database) later.
 */
export type Cohort = {
  id: string;
  label: string;
  classLevel: 10 | 12;
  students: number;
  average: number;
  topics: { chapterId: string; percentage: number }[];
  /** Student counts for the score bands in SPREAD_LABELS. */
  spread: number[];
  /** Initials only, to protect privacy. */
  needsSupport: { initials: string; percentage: number }[];
};

export const SPREAD_LABELS = ["0-20", "20-40", "40-50", "50-70", "70-85", "85+"];

export const cohorts: Cohort[] = [
  {
    id: "10A", label: "Class 10A", classLevel: 10, students: 42, average: 68,
    topics: [
      { chapterId: "life-processes", percentage: 82 },
      { chapterId: "light", percentage: 74 },
      { chapterId: "arithmetic-progressions", percentage: 66 },
      { chapterId: "linear-equations", percentage: 58 },
      { chapterId: "quadratic-equations", percentage: 41 },
    ],
    spread: [3, 5, 8, 15, 7, 4],
    needsSupport: [{ initials: "A. K.", percentage: 32 }, { initials: "R. M.", percentage: 35 }, { initials: "T. S.", percentage: 38 }],
  },
  {
    id: "10B", label: "Class 10B", classLevel: 10, students: 38, average: 64,
    topics: [
      { chapterId: "life-processes", percentage: 71 },
      { chapterId: "light", percentage: 64 },
      { chapterId: "arithmetic-progressions", percentage: 72 },
      { chapterId: "linear-equations", percentage: 69 },
      { chapterId: "quadratic-equations", percentage: 55 },
    ],
    spread: [2, 4, 7, 13, 8, 4],
    needsSupport: [{ initials: "P. D.", percentage: 36 }, { initials: "S. N.", percentage: 39 }],
  },
  {
    id: "12A", label: "Class 12A", classLevel: 12, students: 36, average: 61,
    topics: [
      { chapterId: "relations-functions", percentage: 77 },
      { chapterId: "solutions", percentage: 70 },
      { chapterId: "matrices", percentage: 66 },
      { chapterId: "electric-charges-fields", percentage: 62 },
      { chapterId: "electrochemistry", percentage: 55 },
      { chapterId: "current-electricity", percentage: 48 },
    ],
    spread: [2, 6, 8, 12, 5, 3],
    needsSupport: [{ initials: "V. R.", percentage: 29 }, { initials: "M. T.", percentage: 34 }, { initials: "K. B.", percentage: 37 }],
  },
];