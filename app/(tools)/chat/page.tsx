"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

interface Contact {
  phone: string;
  company: string;
  name: string;
}

interface Sample {
  label: string;
  kind: "voice" | "image";
  file: string;
}

interface TranscriptMessage {
  ts: string;
  role: "customer" | "assistant" | "dispatcher";
  text: string;
  language: string | null;
  fallback: string | null;
  attachment: { kind: "voice" | "image"; path: string } | null;
}

interface ChatState {
  phone: string;
  caseId: string;
  exists: boolean;
  verified: boolean | null;
  replyLanguage: string | null;
  turnCount: number;
  messages: TranscriptMessage[];
  ticketId: string | null;
  ticketStatus: string | null;
  dispatcherState: string | null;
  confirmedVisit: string | null;
  ticket: Record<string, unknown> | null;
  logFile: string;
}

interface Violation {
  code: string;
  detail: string;
}

interface Draft {
  ts: string;
  text: string;
}

interface PendingAttachment {
  kind: "voice" | "image";
  label: string;
  file?: File;
  sample?: string;
}

const POLL_MS = 3_000;

const BAR = "#075E54";
const CANVAS = "#ECE5DD";
const OUTGOING = "#DCF8C6";
const SEND = "#00A884";
const TICK = "#25D366";

const COMPOSER_MAX_PX = 132;

const STATUS_STYLE: Record<string, string> = {
  pending_dispatcher_review: "bg-blue-100 text-blue-900",
  needs_info: "bg-amber-100 text-amber-900",
  escalated_to_human_now: "bg-red-100 text-red-900",
};

const CLOCK = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function clockTime(ts: string): string {
  const when = new Date(ts);
  return Number.isNaN(when.getTime()) ? "" : CLOCK.format(when);
}

export default function ChatPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [samples, setSamples] = useState<Sample[]>([]);
  const [phone, setPhone] = useState("");
  const [customPhone, setCustomPhone] = useState("");
  const [useCustom, setUseCustom] = useState(false);

  const [state, setState] = useState<ChatState | null>(null);
  const [text, setText] = useState("");
  const [pending, setPending] = useState<PendingAttachment[]>([]);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const [blocks, setBlocks] = useState<Violation[]>([]);
  const [faults, setFaults] = useState<string[]>([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);

  const voiceInput = useRef<HTMLInputElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const attachMenu = useRef<HTMLDivElement>(null);
  const attachButton = useRef<HTMLButtonElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const busy = useRef(false);

  useEffect(() => {
    fetch("/api/contacts")
      .then((response) => response.json() as Promise<{ contacts?: Contact[] }>)
      .then((data) => {
        setContacts(data.contacts ?? []);
        const first = data.contacts?.[0];
        if (first) setPhone(first.phone);
      })
      .catch(() => setNotices((old) => [...old, "Could not load the contact list."]));

    fetch("/api/samples")
      .then((response) => response.json() as Promise<{ samples?: Sample[] }>)
      .then((data) => setSamples(data.samples ?? []))
      .catch(() => undefined);
  }, []);

  const activePhone = useCustom ? customPhone.trim() : phone;

  const refresh = useCallback((): Promise<void> => {
    if (!activePhone || busy.current) return Promise.resolve();
    return fetch(`/api/chat/state?phone=${encodeURIComponent(activePhone)}`)
      .then((response) => response.json() as Promise<ChatState & { error?: string }>)
      .then((data) => {
        if (!data.error) setState(data);
      })
      .catch(() => {});
  }, [activePhone]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [state?.messages.length, sending]);

  useEffect(() => {
    const box = composer.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, COMPOSER_MAX_PX)}px`;
  }, [text]);

  useEffect(() => {
    if (!attachOpen) return;

    function closeOnOutsideClick(event: MouseEvent): void {
      const target = event.target as Node | null;
      if (!target) return;
      if (attachButton.current?.contains(target)) return;
      if (attachMenu.current?.contains(target)) return;
      setAttachOpen(false);
    }

    function closeOnEscape(event: KeyboardEvent): void {
      if (event.key === "Escape") setAttachOpen(false);
    }

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [attachOpen]);

  function note(message: string): void {
    setNotices((old) => [...old, message]);
  }

  function clearScreen(): void {
    setState(null);
    setDraft(null);
    setBlocks([]);
    setNotices([]);
    setFaults([]);
  }

  function attach(item: PendingAttachment): void {
    setPending((old) => [...old, item]);
    setAttachOpen(false);
    requestAnimationFrame(() => composer.current?.focus());
  }

  async function send(): Promise<void> {
    if (!activePhone) {
      note("Choose a sender first.");
      return;
    }
    if (pending.length === 0 && !text.trim()) {
      note("Nothing to send — type a message, or attach a file.");
      return;
    }

    const outgoing: FormData[] = [];
    if (pending.length === 0) {
      const form = new FormData();
      form.set("phone", activePhone);
      form.set("kind", "text");
      form.set("text", text);
      outgoing.push(form);
    } else {
      pending.forEach((attachment, index) => {
        const form = new FormData();
        form.set("phone", activePhone);
        form.set("kind", attachment.kind);
        if (attachment.sample) form.set("sample", attachment.sample);
        else if (attachment.file) form.set("file", attachment.file);
        if (index === 0 && text.trim()) form.set("text", text);
        outgoing.push(form);
      });
    }

    setDraft({
      ts: new Date().toISOString(),
      text: [
        ...pending.map(
          (attachment) =>
            `${attachment.kind === "voice" ? "Voice note" : "Photo"}: ${attachment.label}`,
        ),
        text,
      ]
        .filter((part) => part.trim())
        .join("\n"),
    });
    setText("");
    setPending([]);
    if (voiceInput.current) voiceInput.current.value = "";
    if (imageInput.current) imageInput.current.value = "";
    setSending(true);
    busy.current = true;
    try {
      for (const form of outgoing) {
        const response = await fetch("/api/chat/message", { method: "POST", body: form });
        const data = (await response.json()) as {
          error?: string;
          detail?: string;
          guardrailBlocks?: Violation[];
        };
        if (data.detail) setFaults((old) => [...old, data.detail as string]);
        if (data.error) {
          note(data.error);
          break;
        }
        setBlocks(data.guardrailBlocks ?? []);
      }
    } catch {
      note("The message could not be sent. Is the server still running?");
      setFaults((old) => [...old, "The request to /api/chat/message did not complete."]);
    } finally {
      busy.current = false;
      await refresh();
      setDraft(null);
      setSending(false);
    }
  }

  async function reset(): Promise<void> {
    if (!activePhone) return;
    busy.current = true;
    try {
      await fetch("/api/chat/reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone: activePhone }),
      });
      setBlocks([]);
      setNotices([]);
      setDraft(null);
    } catch {
      note("Could not start a new conversation.");
    } finally {
      busy.current = false;
      await refresh();
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center gap-6 bg-neutral-200 p-8 lg:flex-row lg:items-start lg:justify-center">
      <div className="flex h-[min(82vh,900px)] w-full max-w-[38rem] flex-col overflow-hidden rounded-xl bg-white shadow-lg">
        <header className="flex items-center gap-3 px-3 py-2 text-white" style={{ background: BAR }}>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/25 text-lg font-semibold">
            C
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate font-medium">RepairScribe AI</p>
            <p className="truncate text-xs text-white/70">
              {sending ? "typing…" : "WhatsApp simulator"}
            </p>
          </div>
          <Link
            href="/app"
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/20 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/30"
          >
            <HomeIcon />
            Home
          </Link>
        </header>

        <section className="flex flex-wrap items-center gap-2 border-b border-neutral-200 bg-neutral-100 px-3 py-2 text-xs">
          <select
            className="min-w-0 flex-1 rounded border border-neutral-300 bg-white px-2 py-1"
            value={useCustom ? "__custom" : phone}
            onChange={(event) => {
              const value = event.target.value;
              clearScreen();
              if (value === "__custom") setUseCustom(true);
              else {
                setUseCustom(false);
                setPhone(value);
              }
            }}
          >
            {contacts.map((contact) => (
              <option key={contact.phone} value={contact.phone}>
                {contact.phone} ({contact.company} – {contact.name})
              </option>
            ))}
            <option value="__custom">Custom number…</option>
          </select>

          {useCustom && (
            <input
              className="w-36 rounded border border-neutral-300 bg-white px-2 py-1"
              placeholder="+971500009999"
              value={customPhone}
              onChange={(event) => {
                clearScreen();
                setCustomPhone(event.target.value);
              }}
            />
          )}

          <button
            type="button"
            onClick={() => void reset()}
            className="rounded border border-neutral-300 bg-white px-2 py-1 hover:bg-neutral-50"
          >
            New conversation
          </button>

          <button
            type="button"
            onClick={() => setPanelOpen((open) => !open)}
            className="rounded border border-neutral-300 bg-white px-2 py-1 hover:bg-neutral-50"
          >
            {panelOpen ? "Hide" : "Show"} internal view
          </button>
        </section>

        <div
          className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-3 py-3"
          style={{ background: CANVAS }}
        >
          {state?.messages.length === 0 && !draft && (
            <p className="mx-auto w-fit rounded-full bg-white/80 px-3 py-1 text-center text-[11px] text-neutral-600 shadow-sm">
              No messages yet. Say what is wrong with the equipment.
            </p>
          )}

          {state?.messages.map((message, index) => (
            <Bubble key={`${message.ts}-${index}`} message={message} />
          ))}

          {draft && (
            <Bubble
              message={{
                ts: draft.ts,
                role: "customer",
                text: draft.text,
                language: null,
                fallback: null,
                attachment: null,
              }}
            />
          )}

          {sending && <Typing />}

          {notices.map((notice, index) => (
            <p
              key={`${notice}-${index}`}
              className="mx-auto w-fit rounded-full bg-[#FDF3C7] px-3 py-1 text-center text-[11px] text-neutral-700 shadow-sm"
            >
              {notice}
            </p>
          ))}
          <div ref={bottom} />
        </div>

        <div className="space-y-2 bg-neutral-100 px-2 py-2">
          {pending.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 px-1 text-[11px] text-neutral-600">
              {pending.map((attachment, index) => (
                <span
                  key={`${attachment.label}-${index}`}
                  className="flex items-center gap-1.5 rounded-full bg-white px-2 py-0.5 shadow-sm"
                >
                  {attachment.kind === "voice" ? "Voice note" : "Photo"}: {attachment.label}
                  <button
                    type="button"
                    aria-label={`Remove ${attachment.label}`}
                    className="text-neutral-500 hover:text-neutral-800"
                    onClick={() =>
                      setPending((old) => old.filter((_, position) => position !== index))
                    }
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="relative flex items-end gap-2">
            {attachOpen && (
              <div
                ref={attachMenu}
                className="absolute bottom-12 left-0 z-10 w-56 space-y-1 rounded-lg bg-white p-2 text-sm shadow-lg"
              >
                <label className="block cursor-pointer rounded px-2 py-1 hover:bg-neutral-100">
                  Voice note
                  <input
                    ref={voiceInput}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) attach({ kind: "voice", label: file.name, file });
                      event.target.value = "";
                      setAttachOpen(false);
                    }}
                  />
                </label>

                <label className="block cursor-pointer rounded px-2 py-1 hover:bg-neutral-100">
                  Photo
                  <input
                    ref={imageInput}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) attach({ kind: "image", label: file.name, file });
                      event.target.value = "";
                      setAttachOpen(false);
                    }}
                  />
                </label>

                <label className="block px-2 py-1 text-xs text-neutral-500">
                  Sample file
                  <select
                    className="mt-1 w-full rounded border border-neutral-300 px-1 py-1 text-sm text-neutral-900"
                    value=""
                    onChange={(event) => {
                      const chosen = samples.find((sample) => sample.file === event.target.value);
                      if (!chosen) return;
                      attach({ kind: chosen.kind, label: chosen.label, sample: chosen.file });
                    }}
                  >
                    <option value="">(none)</option>
                    {samples.map((sample) => (
                      <option key={sample.file} value={sample.file}>
                        {sample.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            <div className="flex flex-1 items-end gap-1 rounded-3xl bg-white px-2 py-1 shadow-sm">
              <button
                ref={attachButton}
                type="button"
                aria-label="Attach a file"
                aria-expanded={attachOpen}
                onClick={() => setAttachOpen((open) => !open)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100"
              >
                <Paperclip />
              </button>
              <textarea
                ref={composer}
                rows={1}
                className="min-w-0 flex-1 resize-none bg-transparent px-1 py-1.5 text-sm leading-5 outline-none"
                dir="auto"
                placeholder="Type a message…"
                value={text}
                disabled={sending}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send();
                  }
                }}
              />
            </div>

            <button
              type="button"
              aria-label="Send"
              onClick={() => void send()}
              disabled={sending}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white shadow-sm disabled:opacity-50"
              style={{ background: SEND }}
            >
              <SendArrow />
            </button>
          </div>
        </div>
      </div>

      {panelOpen && <InternalPanel state={state} blocks={blocks} faults={faults} />}
    </main>
  );
}

function Bubble({ message }: { message: TranscriptMessage }) {
  const outgoing = message.role === "customer";
  const fromDispatcher = message.role === "dispatcher";
  const time = clockTime(message.ts);

  return (
    <div className={`flex ${outgoing ? "justify-end" : "justify-start"}`}>
      <div
        dir="auto"
        className={`relative max-w-[70%] rounded-lg px-2.5 pt-1.5 pb-1 text-sm whitespace-pre-wrap shadow-sm ${
          outgoing ? "rounded-tr-none" : "rounded-tl-none bg-white"
        }`}
        style={outgoing ? { background: OUTGOING } : undefined}
      >
        <span
          aria-hidden="true"
          className={`absolute top-0 h-0 w-0 border-t-[8px] ${
            outgoing
              ? "-right-[7px] border-r-[8px] border-r-transparent"
              : "-left-[7px] border-l-[8px] border-l-transparent border-t-white"
          }`}
          style={outgoing ? { borderTopColor: OUTGOING } : undefined}
        />

        {fromDispatcher && (
          <span className="mb-0.5 block text-[11px] font-bold" style={{ color: BAR }}>
            RepairScribe AI Dispatcher
          </span>
        )}

        {message.attachment && <Attachment attachment={message.attachment} />}

        {message.text ? (
          <span>{message.text}</span>
        ) : (
          !message.attachment && <span className="text-neutral-500">(no text)</span>
        )}

        <span className="float-right mt-1 ml-2 flex items-center gap-1 text-[10px] text-neutral-500 select-none">
          {time}
          {outgoing && <DoubleTick />}
        </span>
      </div>
    </div>
  );
}

function Attachment({ attachment }: { attachment: { kind: "voice" | "image"; path: string } }) {
  const source = `/api/media?path=${encodeURIComponent(attachment.path)}`;
  if (attachment.kind === "voice") {
    return <audio controls src={source} className="mb-1 block h-9 w-56 max-w-full" />;
  }
  return (
    <a href={source} target="_blank" rel="noreferrer" className="mb-1 block">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={source}
        alt="Photo sent by the customer"
        className="max-h-56 w-full rounded-md object-cover"
      />
    </a>
  );
}

function DoubleTick() {
  return (
    <svg viewBox="0 0 18 12" className="h-3 w-4 fill-none" stroke={TICK} aria-hidden="true">
      <path d="M1 6.5 4.2 10 10.5 2" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 6.5 10.2 10 16.5 2" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Typing() {
  return (
    <div className="flex justify-start">
      <div className="relative rounded-lg rounded-tl-none bg-white px-3 py-2.5 shadow-sm">
        <span
          aria-hidden="true"
          className="absolute top-0 -left-[7px] h-0 w-0 border-t-[8px] border-t-white border-l-[8px] border-l-transparent"
        />
        <span className="sr-only">The service desk is typing</span>
        <span aria-hidden="true" className="flex items-center gap-1">
          {[0, 160, 320].map((delay) => (
            <span
              key={delay}
              className="h-1.5 w-1.5 animate-bounce rounded-full bg-neutral-400"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </span>
      </div>
    </div>
  );
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" aria-hidden="true">
      <path
        d="M3 10.5 12 3l9 7.5M5.5 9.5V20h13V9.5M9.5 20v-5.5h5V20"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Paperclip() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" aria-hidden="true">
      <path
        d="M20 10.5 11.5 19a4.5 4.5 0 0 1-6.4-6.4l8.5-8.5a3 3 0 0 1 4.3 4.3l-8.5 8.5a1.5 1.5 0 0 1-2.1-2.1l7.8-7.8"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SendArrow() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
      <path d="M3 20.5 21 12 3 3.5l3.6 7.2L15 12l-8.4 1.3z" />
    </svg>
  );
}

function InternalPanel({
  state,
  blocks,
  faults,
}: {
  state: ChatState | null;
  blocks: Violation[];
  faults: string[];
}) {
  return (
    <aside className="w-full max-w-[38rem] shrink-0 space-y-3 self-stretch overflow-y-auto rounded-lg border border-neutral-300 bg-neutral-100 p-3 text-sm shadow-sm lg:max-h-[min(82vh,900px)] lg:w-96 lg:max-w-none">
      <h2 className="font-semibold">
        Internal view{" "}
        <span className="font-normal text-neutral-500">(not visible to the customer)</span>
      </h2>

      <dl className="space-y-1">
        <Row label="Case">{state?.caseId ?? "—"}</Row>
        <Row label="Verified sender">
          {state?.verified === null || state?.verified === undefined
            ? "—"
            : state.verified
              ? "yes"
              : "no"}
        </Row>
        <Row label="Reply language">{state?.replyLanguage ?? "—"}</Row>
        <Row label="Customer turns">{state?.turnCount ?? 0}</Row>
        <Row label="Ticket">{state?.ticketId ?? "none yet"}</Row>
        <Row label="Dispatcher">{state?.dispatcherState ?? "—"}</Row>
        <Row label="Confirmed visit">{state?.confirmedVisit ?? "not confirmed"}</Row>
      </dl>

      {state?.ticketStatus && (
        <span
          className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
            STATUS_STYLE[state.ticketStatus] ?? "bg-neutral-200 text-neutral-800"
          }`}
        >
          {state.ticketStatus.replaceAll("_", " ")}
        </span>
      )}

      <div>
        <h3 className="font-medium">Guardrail blocks this turn</h3>
        {blocks.length === 0 ? (
          <p className="text-neutral-500">None.</p>
        ) : (
          <ul className="list-disc pl-5 text-xs text-red-800">
            {blocks.map((block, index) => (
              <li key={`${block.code}-${index}`}>
                <strong>{block.code}</strong>: {block.detail}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="font-medium">Technical failures</h3>
        {faults.length === 0 ? (
          <p className="text-neutral-500">None.</p>
        ) : (
          <ul className="list-disc space-y-1 pl-5 text-xs break-all text-red-800">
            {faults.map((fault, index) => (
              <li key={`${fault}-${index}`}>{fault}</li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="font-medium">Ticket JSON</h3>
        <pre className="max-h-80 overflow-auto rounded bg-neutral-900 p-2 text-[11px] leading-snug text-neutral-100">
          {state?.ticket ? JSON.stringify(state.ticket, null, 2) : "No ticket yet."}
        </pre>
      </div>

      <p className="text-xs break-all text-neutral-500">Run log: {state?.logFile ?? "—"}</p>
    </aside>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-neutral-500">{label}</dt>
      <dd className="text-right font-medium break-all">{children}</dd>
    </div>
  );
}
