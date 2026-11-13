import "@/styles/student-dashboard.css";
import "@/styles/study-tools.css";
import "@/styles/folders.css";
import "@/styles/ask-dock.css";
import AppShell from "@/components/session";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return <AppShell role="student">{children}</AppShell>;
}
