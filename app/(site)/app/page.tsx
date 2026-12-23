import type { Metadata } from "next";
import "../styles/app.css";
import AppShell from "./AppShell.tsx";

export const metadata: Metadata = {
  title: "Dashboard · RepairScribe AI",
  description: "RepairScribe AI dashboard.",
};

export default function AppPage() {
  return <AppShell />;
}
