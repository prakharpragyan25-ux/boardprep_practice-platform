"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getSession, requestOtp } from "@/lib/auth";
import AuthShell from "@/components/AuthShell";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [regNo, setRegNo] = useState("");
  const [error, setError] = useState<{ field?: "email" | "regNo"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const result = await requestOtp(email, regNo);
    setBusy(false);
    if (!result.ok) {
      setError({ field: result.field, text: result.error });
      return;
    }
    if (result.direct) {
      const session = getSession();
      const target =
        session?.role === "teacher"
          ? "/teacher/dashboard"
          : session?.role === "admin"
            ? "/student/admin"
            : "/student/dashboard";
      router.replace(target);
      return;
    }
    router.push("/verify-otp");
  }

  const emailError = error && error.field !== "regNo" ? error.text : "";
  const regNoError = error?.field === "regNo" ? error.text : "";

  return (
    <AuthShell title="Sign in" onSubmit={submit}>
      <p>We email you a 6-digit code. No password to remember.</p>

      <label className="field">
        <span className="sr-only">Email address</span>
        <input
          className="input"
          type="text"
          inputMode="email"
          autoComplete="email"
          placeholder="Email, like name@school.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
          }}
          aria-invalid={emailError ? true : undefined}
          aria-describedby={emailError ? "email-error" : undefined}
        />
        {emailError && (
          <p id="email-error" className="error" role="alert">
            {emailError}
          </p>
        )}
      </label>

      <label className="field">
        <span className="sr-only">School registration number</span>
        <input
          className="input"
          type="text"
          autoComplete="off"
          placeholder="School registration number"
          value={regNo}
          onChange={(e) => {
            setRegNo(e.target.value);
            setError(null);
          }}
          aria-invalid={regNoError ? true : undefined}
          aria-describedby={regNoError ? "regno-error" : undefined}
        />
        {regNoError && (
          <p id="regno-error" className="error" role="alert">
            {regNoError}
          </p>
        )}
      </label>

      <button className="auth-btn" type="submit" disabled={busy}>
        {busy ? "Checking" : "Send code"}
      </button>

      <div className="auth-foot">
        <p>
          <Link href="/terms">Terms of Service</Link> and <Link href="/privacy">Privacy Policy</Link>
        </p>
      </div>
    </AuthShell>
  );
}
