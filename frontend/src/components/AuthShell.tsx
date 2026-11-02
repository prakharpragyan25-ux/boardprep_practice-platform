import "@/styles/login.css";
import Logo from "@/components/Logo";

export default function AuthShell({
  title,
  onSubmit,
  children,
}: {
  title: string;
  onSubmit: (e: React.FormEvent) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="center-page auth-page">
      <form className="auth-card" onSubmit={onSubmit} noValidate>
        <div className="auth-head">
          <span className="auth-shape one" aria-hidden="true" />
          <span className="auth-shape two" aria-hidden="true" />
          <span className="auth-shape three" aria-hidden="true" />
          <p className="auth-brand">
            <Logo onColor />
          </p>
          <h1 className="auth-title">{title}</h1>
        </div>
        <div className="auth-body">{children}</div>
      </form>
    </div>
  );
}
