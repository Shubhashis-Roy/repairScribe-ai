import type { Metadata } from "next";
import type { ReactNode } from "react";
import { THEME_BOOT_SCRIPT } from "./_lib/site.ts";
import "./styles/base.css";
import "./styles/icons.css";

// Root layout for the public website, login and the new app shell. It is a
// separate root layout from (tools) on purpose: this design system styles bare
// elements (section, footer, dialog), which would leak into the Tailwind tool
// pages if both shared one layout. Moving between the two groups is a full
// page load, so neither stylesheet ever sees the other's pages.
export const metadata: Metadata = {
  title: "RepairScribe AI",
  description:
    "AI operations assistant for HVAC, chiller, cold-room and compressed-air service companies.",
};

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    // The boot script sets data-theme before React hydrates, hence the warning opt-out.
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
