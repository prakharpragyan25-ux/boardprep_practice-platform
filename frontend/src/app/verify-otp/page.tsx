"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getChallenge, getSession, requestOtp, verifyOtp } from "@/lib/auth";
import CardDoodle from "@/components/CardDoodle";

export default function VerifyOtpPage() {
  const router = useRouter();
  const [info, setInfo] = useState<ReturnType<typeof getChallenge>>(null);
  const [ready, setReady] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const current = getChallenge();
    if (!current) {
      router.replace("/login");
      return;
    }
    setInfo(current);
    setReady(true);
  }, [router]);

  // refresh the resend countdown every second
  useEffect(() => {
    if (!ready) return;
    const id = setInterval(() => setInfo(getChallenge()), 1000);
    return () => clearInterval(id);
  }, [ready]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const result = verifyOtp(code);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    const session = getSession();
    router.replace(`/${session?.role ?? "student"}/dashboard`);
  }

  function resend() {
    if (!info) return;
    const result = requestOtp(info.email);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    setCode("");
    setInfo(getChallenge());
  }

  if (!ready || !info) {
    return (
      <div className="center-page" aria-busy="true">
        <div className="skeleton" style={{ width: 320, height: 220 }} />
      </div>
    );
  }

  return (
    <div className="center-page">
      <form className="card tinted a-emerald has-doodle" style={{ width: "100%", maxWidth: 400 }} onSubmit={submit} noValidate>
        <CardDoodle name="pencil" />
        <div className="logo" style={{ margin: "0 0 1rem" }}>
          Board<b>Prep</b>
        </div>
        <h2>Enter your code</h2>
        <p>
          We sent a 6-digit code to <strong style={{ color: "var(--ink)" }}>{info.email}</strong>. It works
          for 5 minutes.
        </p>

        <p className="notice" style={{ marginBottom: "1rem" }}>
          Demo mode: no email was sent. Your code is{" "}
          <strong style={{ color: "var(--sand)", letterSpacing: "0.1em" }}>{info.demoCode}</strong>.
        </p>

        <label className="field">
          <span>6-digit code</span>
          <input
            className="input"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="123456"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, ""));
              setError("");
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "otp-error" : undefined}
            required
          />
          {error && (
            <p id="otp-error" className="error" role="alert">
              {error}
            </p>
          )}
        </label>

        <button className="btn btn-primary" style={{ width: "100%" }} type="submit" disabled={code.length !== 6}>
          Verify and continue
        </button>

        <div className="row-between" style={{ marginTop: "1rem" }}>
          <Link href="/login" className="muted">
            Use a different email
          </Link>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ minHeight: 34 }}
            onClick={resend}
            disabled={info.resendInSeconds > 0}
          >
            {info.resendInSeconds > 0 ? `Resend in ${info.resendInSeconds}s` : "Resend code"}
          </button>
        </div>
      </form>
    </div>
  );
}
