"use client";

import { useParams } from "next/navigation";
import QuestionForm from "@/components/QuestionForm";

export default function EditQuestionPage() {
  const questionId = useParams<{ questionId: string }>()?.questionId ?? "";
  return <QuestionForm questionId={questionId} />;
}