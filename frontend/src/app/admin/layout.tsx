import AppShell from "@/components/session";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AppShell role="student">{children}</AppShell>;
}
