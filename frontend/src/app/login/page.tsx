"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { requestOtp } from "@/lib/auth";
import CardDoodle from "@/components/CardDoodle";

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
    router.push("/verify-otp");
  }

  return (
    <div className="center-page">
      <form className="card tinted a-emerald has-doodle" style={{ width: "100%", maxWidth: 400 }} onSubmit={submit} noValidate>
        <CardDoodle name="pencil" />
        <div className="logo" style={{ margin: "0 0 1rem" }}>
          Board<b>Prep</b>
        </div>
        <h2>Sign in</h2>
        <p>We email you a 6-digit code. No password to remember.</p>

        <label className="field">
          <span>Email address</span>
          <input
            className="input"
            type="email"
            autoComplete="email"
            placeholder="name@school.com"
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

        <button className="btn btn-primary" style={{ width: "100%" }} type="submit">
          Send code
        </button>

        <p className="notice" style={{ marginTop: "1rem" }}>
          Demo mode: no email is sent yet. The code is shown on the next screen. An address with
          &quot;teacher&quot; in it opens the teacher view.
        </p>
        <p className="muted" style={{ marginTop: "0.75rem" }}>
          <Link href="/terms">Terms of Service</Link> and <Link href="/privacy">Privacy Policy</Link>
        </p>
      </form>
    </div>
  );
}
