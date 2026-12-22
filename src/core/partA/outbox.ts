import fs from "node:fs";
import path from "node:path";
import { getConfig, type Config } from "../shared/config.ts";

export type OutboundSource = "assistant" | "dispatcher";

export interface OutboundMessage {
  ts: string;
  case_id: string;
  ticket_id: string | null;
  to_phone: string;
  language: string;
  source: OutboundSource;
  text: string;
  fallback: string | null;
}

export interface Outbox {
  append: (message: OutboundMessage) => void;
  read: () => OutboundMessage[];
  forCase: (caseId: string) => OutboundMessage[];
  startNewConversation: (caseId: string) => void;
  file: string;
}

export function createOutbox(config: Config = getConfig()): Outbox {
  const file = path.join(config.paths.data, "outbox.jsonl");
  const cursorFile = path.join(config.paths.data, "outbox-cursors.json");

  function readCursors(): Record<string, number> {
    if (!fs.existsSync(cursorFile)) return {};
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(cursorFile, "utf8"));
      return typeof parsed === "object" && parsed !== null
        ? (parsed as Record<string, number>)
        : {};
    } catch {
      return {};
    }
  }

  function read(): OutboundMessage[] {
    if (!fs.existsSync(file)) return [];
    return fs
      .readFileSync(file, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as OutboundMessage);
  }

  return {
    file,
    read,

    append(message) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.appendFileSync(file, `${JSON.stringify(message)}\n`, "utf8");
    },

    forCase(caseId) {
      const all = read().filter((message) => message.case_id === caseId);
      return all.slice(readCursors()[caseId] ?? 0);
    },

    startNewConversation(caseId) {
      const cursors = readCursors();
      cursors[caseId] = read().filter((message) => message.case_id === caseId).length;
      fs.mkdirSync(path.dirname(cursorFile), { recursive: true });
      fs.writeFileSync(cursorFile, `${JSON.stringify(cursors, null, 2)}\n`, "utf8");
    },
  };
}
