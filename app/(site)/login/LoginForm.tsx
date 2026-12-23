"use client";

import { useState, type FormEvent } from "react";
import { isEmail, validate } from "../_lib/site.ts";
import { Icon, SoonButton } from "../_lib/ui.tsx";

// Preview sign-in: there is no auth backend yet, so any well-formed email and a
// password of 8+ characters opens the app. The note under the form says so,
// and nothing typed here is sent or stored.
export default function LoginForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const ok = validate([
      ["email", isEmail],
      [
        "password",
        (v) => (!v ? "Enter your password." : v.length < 8 ? "Use at least 8 characters." : ""),
      ],
    ]);
    if (!ok) return;
    setBusy(true);
    // TODO: replace with the real sign-in request once auth exists.
    setTimeout(() => {
      // A full load, not router.push: /app must not inherit the landing page's CSS.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = "/app";
    }, 1000);
  }

  return (
    <form className="card login-card" noValidate onSubmit={onSubmit}>
      <h1>Sign in</h1>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input
          className="input"
          id="email"
          type="email"
          autoComplete="username"
          placeholder="you@company.com"
          required
          aria-describedby="email-e"
        />
        <p className="error" id="email-e" />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <div className="pw">
          <input
            className="input"
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            aria-describedby="password-e"
          />
          <button
            className="icon-btn"
            type="button"
            aria-label="Show password"
            aria-pressed={showPassword}
            onClick={() => setShowPassword((s) => !s)}
          >
            <Icon name={showPassword ? "eye-off" : "eye"} />
          </button>
        </div>
        <p className="error" id="password-e" />
      </div>
      <div className="between">
        <label className="check">
          <input type="checkbox" id="remember" />
          Remember me
        </label>
        <SoonButton className="text-btn" message="Password reset isn’t connected in this preview.">
          Forgot password?
        </SoonButton>
      </div>
      <button className="btn primary wide" type="submit" disabled={busy}>
        {busy ? (
          <>
            <span className="spin" aria-hidden="true" />
            Signing in
          </>
        ) : (
          "Sign in"
        )}
      </button>
      <div className="or">
        <span>or</span>
      </div>
      <SoonButton className="btn wide" message="Google sign-in isn’t connected in this preview.">
        Continue with Google
      </SoonButton>
      <p className="note">
        Preview: any email and a password of 8 or more characters opens the app. Nothing is sent or
        stored.
      </p>
    </form>
  );
}
