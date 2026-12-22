import fs from "node:fs";
import path from "node:path";
import { getConfig, type Config } from "../shared/config.ts";
import { caseIdFromPhone } from "./caseState.ts";

interface Pointers {
  [phone: string]: number;
}

export interface Conversations {
  current: (phone: string) => string;
  start: (phone: string) => string;
  file: string;
}

export function createConversations(config: Config = getConfig()): Conversations {
  const file = path.join(config.paths.data, "conversations.json");

  function read(): Pointers {
    if (!fs.existsSync(file)) return {};
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
      return typeof parsed === "object" && parsed !== null ? (parsed as Pointers) : {};
    } catch {
      return {};
    }
  }

  function idFor(phone: string, number: number): string {
    const base = caseIdFromPhone(phone);
    return number <= 1 ? base : `${base}-${number}`;
  }

  return {
    file,

    current(phone) {
      return idFor(phone, read()[phone] ?? 1);
    },

    start(phone) {
      const pointers = read();
      const next = (pointers[phone] ?? 1) + 1;
      pointers[phone] = next;
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, `${JSON.stringify(pointers, null, 2)}\n`, "utf8");
      return idFor(phone, next);
    },
  };
}
