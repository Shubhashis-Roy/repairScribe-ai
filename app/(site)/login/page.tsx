import type { Metadata } from "next";
import "../styles/app.css";
import { Brand, CircuitLink, ThemeToggle } from "../_lib/ui.tsx";
import LoginForm from "./LoginForm.tsx";

export const metadata: Metadata = {
  title: "Sign in · RepairScribe AI",
  description: "Sign in to RepairScribe AI.",
};

export default function LoginPage() {
  return (
    <div className="login">
      <aside className="brand-panel">
        <Brand href="/" label="RepairScribe AI home" />
        <CircuitLink />
        <p className="tagline">
          AI understands the language. Code enforces the rules. Humans make the calls.
        </p>
      </aside>
      <main className="login-main">
        <div className="login-top">
          {/* Plain <a> on purpose: a full load keeps each page's stylesheet to itself. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="btn ghost small" href="/">
            Back to website
          </a>
          <ThemeToggle />
        </div>
        <LoginForm />
      </main>
    </div>
  );
}
