import { redirect } from "next/navigation";

export default function StudentTeacherRedirect() {
  redirect("/teacher/dashboard");
}
