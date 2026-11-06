import AppShell from "@/components/session";
import TeacherShell from "@/components/teacher/TeacherShell";

export const metadata = {
  title: "Teacher Dashboard - BoardPrep",
};

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell role="teacher">
      <TeacherShell>{children}</TeacherShell>
    </AppShell>
  );
}
