import { questions } from "@/data/content";

/** One fixed multiple-choice question per calendar day. */
export function todaysQuestion() {
  const mcqs = questions.filter((q) => q.type === "mcq");
  const day = Math.floor(Date.now() / 86_400_000);
  return mcqs[day % mcqs.length];
}