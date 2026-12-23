"use client";

import { toggleTheme, toast } from "./site.ts";

// Small pieces shared by the three pages.

export const LOGO = "/brand/logo-mark.png";

export function Icon({ name, className = "" }: { name: string; className?: string }) {
  return <i className={`icon i-${name}${className ? ` ${className}` : ""}`} aria-hidden="true" />;
}

export function Brand({ href, label }: { href: string; label: string }) {
  return (
    <a className="brand" href={href} aria-label={label}>
      {/* eslint-disable-next-line @next/next/no-img-element -- tiny static logo, no optimisation needed */}
      <img src={LOGO} alt="" width={32} height={32} />
      <span>
        RepairScribe <b>AI</b>
      </span>
    </a>
  );
}

export function ThemeToggle() {
  return (
    <button className="icon-btn" type="button" onClick={toggleTheme} aria-label="Switch colour theme">
      <Icon name="sun" className="sun" />
      <Icon name="moon" className="moon" />
    </button>
  );
}

// A control that is not wired up yet: says so instead of doing nothing.
export function SoonButton({
  message,
  className,
  children,
}: {
  message: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button className={className} type="button" onClick={() => toast(message)}>
      {children}
    </button>
  );
}

// The animated circuit traces used by the hero and the login panel.
const TRACE_PATHS = [
  "M0 70H50L96 160V196",
  "M0 150H34L74 190V220H84",
  "M0 220H78",
  "M0 290H34L74 250V226",
  "M0 370H50L96 280V246",
  "M144 196V160L190 70H240",
  "M156 220H166V190L206 150H240",
  "M162 220H240",
  "M166 226V250L206 290H240",
  "M144 246V280L190 370H240",
];
const TRACE_ENDS = [70, 150, 220, 290, 370];

export function CircuitLink() {
  return (
    <div className="link">
      <svg className="traces" viewBox="0 0 240 440" aria-hidden="true">
        <defs>
          <linearGradient id="flow" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="240" y2="0">
            <stop stopColor="#38BDF8" />
            <stop offset="1" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        {TRACE_PATHS.map((d) => (
          <path key={d} d={d} />
        ))}
        {TRACE_PATHS.map((d) => (
          <path key={`f-${d}`} className="flow" pathLength={100} d={d} />
        ))}
        {TRACE_ENDS.map((y) => (
          <circle key={`l-${y}`} cx="6" cy={y} r="4" />
        ))}
        {TRACE_ENDS.map((y) => (
          <circle key={`r-${y}`} cx="234" cy={y} r="4" />
        ))}
      </svg>
      <div className="core">
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static logo */}
        <img src={LOGO} alt="" />
      </div>
    </div>
  );
}
