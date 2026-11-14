import Image from "next/image";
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
    <div className="center-page auth-page" style={{ position: "relative" }}>
      <Image
        src="/login-bg.webp"
        alt=""
        width={1920}
        height={1080}
        sizes="100vw"
        priority
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          filter: "brightness(0.62) contrast(1.06)",
          zIndex: 0,
          pointerEvents: "none",
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          background:
            "radial-gradient(circle at 20% 45%, rgba(10, 8, 6, 0.68) 0%, rgba(10, 8, 6, 0.45) 50%, rgba(0, 0, 0, 0.65) 100%)",
          zIndex: 0,
          pointerEvents: "none",
        }}
      />
      <form className="auth-card" onSubmit={onSubmit} noValidate style={{ position: "relative", zIndex: 1 }}>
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
