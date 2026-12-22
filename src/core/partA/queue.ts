import fs from "node:fs";
import path from "node:path";
import { getConfig, type Config } from "../shared/config.ts";
import type { Ticket } from "./ticket.ts";

export type DispatcherState = "pending" | "approved" | "rejected";

export interface TicketEnvelope {
  ticket_id: string;
  case_id: string;
  created_at: string;
  updated_at: string;
  dispatcher_state: DispatcherState;
  confirmed_visit: string | null;
  dispatcher_name: string | null;
  rejected_reason: string | null;
  ticket: Ticket;
}

interface QueueFile {
  next_number: number;
  envelopes: TicketEnvelope[];
}

const EMPTY: QueueFile = { next_number: 1, envelopes: [] };

export interface Queue {
  list: () => TicketEnvelope[];
  findByTicketId: (ticketId: string) => TicketEnvelope | null;
  findByCaseId: (caseId: string) => TicketEnvelope | null;
  upsert: (caseId: string, ticket: Ticket, now: Date) => TicketEnvelope;
  replace: (envelope: TicketEnvelope) => void;
  remove: (caseId: string) => void;
  file: string;
}

export function formatTicketId(sequence: number): string {
  return `CHS-${String(sequence).padStart(4, "0")}`;
}

export function createQueue(config: Config = getConfig()): Queue {
  const file = path.join(config.paths.data, "queue.json");

  function read(): QueueFile {
    if (!fs.existsSync(file)) return { ...EMPTY, envelopes: [] };
    return JSON.parse(fs.readFileSync(file, "utf8")) as QueueFile;
  }

  function write(data: QueueFile): void {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  }

  return {
    file,

    list() {
      return read().envelopes;
    },

    findByTicketId(ticketId) {
      return read().envelopes.find((entry) => entry.ticket_id === ticketId) ?? null;
    },

    findByCaseId(caseId) {
      return read().envelopes.find((entry) => entry.case_id === caseId) ?? null;
    },

    upsert(caseId, ticket, now) {
      const data = read();
      const timestamp = now.toISOString();
      const index = data.envelopes.findIndex((entry) => entry.case_id === caseId);
      const existing = index >= 0 ? data.envelopes[index] : undefined;

      if (existing && index >= 0) {
        if (existing.dispatcher_state !== "pending") return existing;

        const updated: TicketEnvelope = { ...existing, ticket, updated_at: timestamp };
        data.envelopes[index] = updated;
        write(data);
        return updated;
      }

      const envelope: TicketEnvelope = {
        ticket_id: formatTicketId(data.next_number),
        case_id: caseId,
        created_at: timestamp,
        updated_at: timestamp,
        dispatcher_state: "pending",
        confirmed_visit: null,
        dispatcher_name: null,
        rejected_reason: null,
        ticket,
      };
      data.next_number += 1;
      data.envelopes.push(envelope);
      write(data);
      return envelope;
    },

    remove(caseId) {
      const data = read();
      const kept = data.envelopes.filter((entry) => entry.case_id !== caseId);
      if (kept.length === data.envelopes.length) return;
      write({ ...data, envelopes: kept });
    },

    replace(envelope) {
      const data = read();
      const index = data.envelopes.findIndex((entry) => entry.ticket_id === envelope.ticket_id);
      if (index < 0) throw new Error(`No ticket ${envelope.ticket_id} in the queue`);
      data.envelopes[index] = envelope;
      write(data);
    },
  };
}
