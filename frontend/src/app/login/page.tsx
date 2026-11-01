"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getSession, requestOtp } from "@/lib/auth";
import AuthShell from "@/components/AuthShell";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const result = requestOtp(email);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.direct) {
      router.replace(`/${getSession()?.role ?? "student"}/dashboard`);
      return;
    }
    router.push("/verify-otp");
  }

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
          placeholder="Email, like name@redschool.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "email-error" : undefined}
          required
        />
        {error && (
          <p id="email-error" className="error" role="alert">
            {error}
          </p>
        )}
      </label>

      <button className="auth-btn" type="submit">
        Send code
      </button>

      <div className="auth-foot">
        <p>
          <Link href="/terms">Terms of Service</Link> and <Link href="/privacy">Privacy Policy</Link>
        </p>
      </div>
    </AuthShell>
  );
}
