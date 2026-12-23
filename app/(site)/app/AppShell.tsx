"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { countUp, toast } from "../_lib/site.ts";
import { Brand, Icon, ThemeToggle } from "../_lib/ui.tsx";

// The signed-in app. The dashboard still shows SAMPLE data (it is labelled so on
// the page); the screens that already work - chat, dispatcher, morning review -
// are linked from their views until they are rebuilt inside this shell.

type View = "dashboard" | "conversations" | "queue" | "triage" | "reviews" | "customers" | "preferences";

const NAV: { view: View; label: string; icon: string }[] = [
  { view: "dashboard", label: "Dashboard", icon: "layout-dashboard" },
  { view: "conversations", label: "Conversations", icon: "messages-square" },
  { view: "queue", label: "Dispatcher queue", icon: "inbox" },
  { view: "triage", label: "Meter triage", icon: "gauge" },
  { view: "reviews", label: "Reviews", icon: "clipboard-check" },
  { view: "customers", label: "Customers & machines", icon: "users" },
  { view: "preferences", label: "Settings", icon: "settings" },
];

interface Placeholder {
  title: string;
  heading: string;
  text: string;
  icon: string;
  tool?: { href: string; label: string };
}

const PLACEHOLDERS: Record<Exclude<View, "dashboard">, Placeholder> = {
  conversations: {
    title: "Conversations",
    heading: "Customer conversations",
    text: "Until WhatsApp is connected, conversations run in the chat simulator: text, voice notes and photos, in any language.",
    icon: "messages-square",
    tool: { href: "/chat", label: "Open the chat simulator" },
  },
  queue: {
    title: "Dispatcher queue",
    heading: "Tickets waiting for a dispatcher",
    text: "The live queue, worst first. Approve a ticket to confirm a visit time with the customer, or reject it.",
    icon: "inbox",
    tool: { href: "/dispatcher", label: "Open the dispatcher queue" },
  },
  triage: {
    title: "Meter triage",
    heading: "Last night’s ranked jobs",
    text: "Billing flags grouped by root cause and ranked by AED at risk, with a draft work order for each job.",
    icon: "gauge",
    tool: { href: "/review", label: "Open the morning triage" },
  },
  reviews: {
    title: "Reviews",
    heading: "Approve, edit or reject work orders",
    text: "Every decision is kept as history with the reviewer’s name. Nothing is ever sent from this screen.",
    icon: "clipboard-check",
    tool: { href: "/review", label: "Open the review page" },
  },
  customers: {
    title: "Customers & machines",
    heading: "No customers added",
    text: "Add customers and their machines so incoming messages can be matched to them.",
    icon: "users",
  },
  preferences: {
    title: "Settings",
    heading: "Nothing to set up yet",
    text: "Team members, languages and guardrail rules will be managed here.",
    icon: "settings",
  },
};

interface Approval {
  t: string;
  who: string;
  tag: [cls: string, text: string];
  kind: "Ticket" | "Work order";
}
type Activity = [icon: string, text: string, when: string];

// SAMPLE data: replace with the queue and triage APIs.
const SAMPLE_APPROVALS: Approval[] = [
  { t: "Cold room not cooling, 9 °C", who: "Example Foods, Unit 7", tag: ["p1", "P1"], kind: "Ticket" },
  { t: "Low ΔT across 20 meters, Block D", who: "Plant operator", tag: ["", "AED 9,200 held"], kind: "Work order" },
  { t: "Compressor tripping on high pressure", who: "Sample Cold Storage", tag: ["p2", "P2"], kind: "Ticket" },
  {
    t: "Meter reading zero, cause cannot be told from this data",
    who: "Site team",
    tag: ["", "AED 1,150 too low"],
    kind: "Work order",
  },
  { t: "Water dripping from ceiling unit", who: "Demo Towers, Flat 1204", tag: ["p3", "P3"], kind: "Ticket" },
];
const SAMPLE_ACTIVITY: Activity[] = [
  ["mic", "Hindi voice note transcribed for Example Foods", "02:14"],
  ["triangle-alert", "Smoke report passed straight to the on-call dispatcher", "01:52"],
  ["shield-check", "Guardrail removed a visit time from a draft reply", "01:20"],
  ["layers", "150 meter flags grouped into 12 jobs", "00:40"],
  ["check", "Ticket approved by Demo user", "Yesterday"],
];

function viewFromHash(): View {
  const id = window.location.hash.slice(1);
  return NAV.some((n) => n.view === id) ? (id as View) : "dashboard";
}

function Nothing({ title, text }: { title: string; text: string }) {
  return (
    <li className="none-left" style={{ gridTemplateColumns: "none" }}>
      <b>{title}</b>
      <span className="muted">{text}</span>
    </li>
  );
}

export default function AppShell() {
  const [view, setView] = useState<View>("dashboard");
  const [mini, setMini] = useState(false);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [openMenu, setOpenMenu] = useState<"bell" | "user" | null>(null);
  const [approvals, setApprovals] = useState(SAMPLE_APPROVALS);
  const [activity, setActivity] = useState(SAMPLE_ACTIVITY);
  const dashRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLElement>(null);

  // Views follow the address (/app#queue …) so the back button and links work.
  useEffect(() => {
    const sync = () => setView(viewFromHash());
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  // Skeletons: drop the loading state when data arrives (simulated for now).
  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(false);
      dashRef.current?.querySelectorAll<HTMLElement>("[data-count]").forEach(countUp);
    }, 900);
    return () => clearTimeout(t);
  }, []);

  // Menus close on an outside click or Escape.
  useEffect(() => {
    if (!openMenu) return;
    const close = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest(".pop") || t.closest(".pop a")) setOpenMenu(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", esc);
    };
  }, [openMenu]);

  const q = query.trim().toLowerCase();
  const shownApprovals = approvals.filter((a) => (a.t + a.who + a.kind + a.tag[1]).toLowerCase().includes(q));
  const shownActivity = activity.filter((a) => a[1].toLowerCase().includes(q));

  function decide(a: Approval, approve: boolean) {
    const done = approve ? "Approved" : "Rejected";
    setApprovals((list) => list.filter((x) => x !== a));
    setActivity((list) => [[approve ? "check" : "x", `${done}: ${a.t}`, "Just now"], ...list]);
    toast(`${done}.`);
    contentRef.current?.focus();
  }

  function toggleMenu(name: "bell" | "user", e: React.MouseEvent) {
    e.stopPropagation();
    setOpenMenu((m) => (m === name ? null : name));
  }

  const page = view === "dashboard" ? null : PLACEHOLDERS[view];

  return (
    <div className={`app${mini ? " mini" : ""}`}>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <aside className="side" id="side">
        <Brand href="/" label="RepairScribe AI website" />
        <nav aria-label="App">
          {NAV.map((n) => (
            <a key={n.view} href={`#${n.view}`} title={n.label} aria-current={view === n.view ? "page" : undefined}>
              <Icon name={n.icon} />
              <span>{n.label}</span>
            </a>
          ))}
        </nav>
        <button
          className="collapse"
          type="button"
          aria-expanded={!mini}
          aria-controls="side"
          onClick={() => setMini((m) => !m)}
        >
          <Icon name="panel-left" />
          <span>Collapse</span>
        </button>
      </aside>

      <div className="main">
        <header className="top">
          <div className="search">
            <Icon name="search" />
            <label className="vh" htmlFor="q">
              Search dashboard
            </label>
            <input
              className="input"
              id="q"
              type="search"
              placeholder="Search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (view !== "dashboard") window.location.hash = "dashboard";
              }}
            />
          </div>
          <ThemeToggle />
          <div className="menu">
            <button
              className="icon-btn"
              type="button"
              aria-label="Notifications"
              aria-expanded={openMenu === "bell"}
              aria-controls="m-bell"
              onClick={(e) => toggleMenu("bell", e)}
            >
              <Icon name="bell" />
              <span className="dot" />
            </button>
            <div className="pop card" id="m-bell" hidden={openMenu !== "bell"}>
              <h2>Notifications</h2>
              <p>
                <b>P1 ticket waiting</b>
                <span className="muted">Example Foods, cold room not cooling</span>
              </p>
              <p>
                <b>Meter triage finished</b>
                <span className="muted">12 jobs ready to review</span>
              </p>
            </div>
          </div>
          <div className="menu">
            <button
              className="avatar"
              type="button"
              aria-label="Account menu"
              aria-expanded={openMenu === "user"}
              aria-controls="m-user"
              onClick={(e) => toggleMenu("user", e)}
            >
              DU
            </button>
            <div className="pop card" id="m-user" hidden={openMenu !== "user"}>
              <p>
                <b>Demo user</b>
                <span className="muted">Dispatcher</span>
              </p>
              <a href="#preferences">
                <Icon name="user" />
                Profile
              </a>
              <a href="/login">
                <Icon name="log-out" />
                Log out
              </a>
            </div>
          </div>
        </header>

        <main id="content" tabIndex={-1} ref={contentRef}>
          <section
            ref={dashRef}
            className={loading ? "loading" : undefined}
            aria-busy={loading}
            hidden={view !== "dashboard"}
          >
            <div className="page-head">
              <h1>Dashboard</h1>
              <span className="tag">Sample data</span>
            </div>
            <div className="dash">
              <article className="card tickets">
                <h2>Open tickets</h2>
                <div className="body">
                  <p className="figure" data-count="14">
                    14
                  </p>
                  <ul className="bars">
                    {(
                      [
                        ["p1", "P1", 29, "var(--red)", 2],
                        ["p2", "P2", 71, "var(--amber)", 5],
                        ["p3", "P3", 100, "var(--accent)", 7],
                      ] as const
                    ).map(([cls, label, width, color, n]) => (
                      <li key={label}>
                        <span className={`tag ${cls}`}>{label}</span>
                        <span className="bar">
                          <i style={{ width: `${width}%`, background: color } as CSSProperties} />
                        </span>
                        <b>{n}</b>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>

              <article className="card triage">
                <h2>Tonight’s triage</h2>
                <div className="body">
                  <p className="figure">
                    <span data-count="12">12</span> <small>jobs from 150 flags</small>
                  </p>
                  <dl className="aed">
                    <div>
                      <dt>Bill held</dt>
                      <dd>AED 18,400</dd>
                    </div>
                    <div>
                      <dt>Bill too low</dt>
                      <dd>AED 6,250</dd>
                    </div>
                    <div>
                      <dt>Bill too high</dt>
                      <dd>AED 3,900</dd>
                    </div>
                  </dl>
                </div>
              </article>

              <article className="card approvals">
                <div className="card-head">
                  <h2>Pending approvals</h2>
                  <span className="tag">{approvals.length} waiting</span>
                </div>
                <div className="body">
                  <ul id="approvals">
                    {shownApprovals.map((a) => (
                      <li key={a.t}>
                        <div>
                          <b>{a.t}</b>
                          <div className="meta">
                            <span className={`tag ${a.tag[0]}`}>{a.tag[1]}</span>
                            <span>
                              {a.kind} for {a.who}
                            </span>
                          </div>
                        </div>
                        <div className="acts">
                          <button
                            className="btn small primary"
                            type="button"
                            aria-label={`Approve: ${a.t}`}
                            onClick={() => decide(a, true)}
                          >
                            Approve
                          </button>
                          <button
                            className="btn small ghost"
                            type="button"
                            aria-label={`Reject: ${a.t}`}
                            onClick={() => decide(a, false)}
                          >
                            Reject
                          </button>
                        </div>
                      </li>
                    ))}
                    {shownApprovals.length === 0 &&
                      (approvals.length ? (
                        <Nothing title="No matching approvals" text="Try a customer, a machine or P1." />
                      ) : (
                        <Nothing title="All caught up" text="New drafts will appear here for approval." />
                      ))}
                  </ul>
                </div>
              </article>

              <article className="card activity">
                <h2>Recent activity</h2>
                <div className="body">
                  <ul id="activity">
                    {shownActivity.map(([icon, text, when], i) => (
                      <li key={`${text}-${i}`}>
                        <Icon name={icon} />
                        <span>{text}</span>
                        <time className="muted">{when}</time>
                      </li>
                    ))}
                    {shownActivity.length === 0 && (
                      <Nothing title="No matching activity" text="Try a different word." />
                    )}
                  </ul>
                </div>
              </article>
            </div>
          </section>

          {page && (
            <section>
              <div className="page-head">
                <h1>{page.title}</h1>
              </div>
              <div className="card empty">
                <Icon name={page.icon} className="grad" />
                <h2>{page.heading}</h2>
                <p className="muted">{page.text}</p>
                {page.tool ? (
                  <a className="btn primary" href={page.tool.href}>
                    {page.tool.label}
                  </a>
                ) : (
                  <a className="btn" href="#dashboard">
                    Back to dashboard
                  </a>
                )}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
