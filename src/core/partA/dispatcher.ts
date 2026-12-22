import { getConfig, type Config } from "../shared/config.ts";
import type { LlmClient } from "../shared/llm.ts";
import type { RunLogger } from "../shared/logger.ts";
import { createCaseStore, type CaseStore } from "./caseState.ts";
import { DESK_TIMEZONE } from "./hours.ts";
import { digitsOnly, normaliseDigits, scanReply } from "./guardrails.ts";
import { createCaseLlm } from "./llmFactory.ts";
import { createOutbox, type Outbox } from "./outbox.ts";
import {
  CONFIRMATION_PROMPT,
  CONFIRMATION_SCHEMA,
  render,
  type ConfirmationOutput,
} from "./prompts/index.ts";
import { createQueue, type Queue, type TicketEnvelope } from "./queue.ts";

export interface ApproveInput {
  date: string;
  windowFrom: string;
  windowTo: string;
  dispatcherName: string;
  calledBackToVerify?: boolean;
}

export interface DispatcherDeps {
  config: Config;
  queue: Queue;
  outbox: Outbox;
  caseStore: CaseStore;
  llm: LlmClient;
  logger: RunLogger;
  now: () => Date;
}

export interface ApprovalResult {
  envelope: TicketEnvelope;
  message: string;
  language: string;
  english: string;
  usedEnglishFallback: boolean;
}

export class DispatcherError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DispatcherError";
  }
}

function buildDeps(caseId: string, overrides: Partial<DispatcherDeps>): DispatcherDeps {
  const config = overrides.config ?? getConfig();
  const supplied =
    overrides.llm && overrides.logger
      ? { client: overrides.llm, logger: overrides.logger }
      : createCaseLlm(caseId);

  return {
    config,
    queue: overrides.queue ?? createQueue(config),
    outbox: overrides.outbox ?? createOutbox(config),
    caseStore: overrides.caseStore ?? createCaseStore(config),
    llm: supplied.client,
    logger: supplied.logger,
    now: overrides.now ?? (() => new Date()),
  };
}

export function listQueue(overrides: Partial<DispatcherDeps> = {}): TicketEnvelope[] {
  const config = overrides.config ?? getConfig();
  const queue = overrides.queue ?? createQueue(config);
  return queue.list();
}

const URGENCY_ORDER = ["P1", "P2", "P3", "P4"];

export function sortQueueForDispatcher(envelopes: TicketEnvelope[]): TicketEnvelope[] {
  return [...envelopes].sort((left, right) => {
    const escalated = (entry: TicketEnvelope) =>
      entry.ticket.status === "escalated_to_human_now" ? 0 : 1;
    if (escalated(left) !== escalated(right)) return escalated(left) - escalated(right);

    const urgency = (entry: TicketEnvelope) => {
      const index = URGENCY_ORDER.indexOf(entry.ticket.urgency_suggested);
      return index < 0 ? URGENCY_ORDER.length : index;
    };
    if (urgency(left) !== urgency(right)) return urgency(left) - urgency(right);

    return right.created_at.localeCompare(left.created_at);
  });
}

export function formatSlot(input: SlotFields): string {
  return `${input.date} ${input.windowFrom}-${input.windowTo}`;
}

const FRIENDLY_DATE = new Intl.DateTimeFormat("en-GB", {
  timeZone: DESK_TIMEZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

export type SlotFields = Pick<ApproveInput, "date" | "windowFrom" | "windowTo">;

export function friendlySlot(input: SlotFields): string {
  const day = new Date(`${input.date}T12:00:00Z`);
  if (Number.isNaN(day.getTime())) return formatSlot(input);
  const date = FRIENDLY_DATE.format(day).replace(",", "");
  return `${date}, ${input.windowFrom}-${input.windowTo} (Dubai time)`;
}

export function confirmationEnglish(ticketId: string, slot: string): string {
  return (
    `Your service visit for ticket ${ticketId} is confirmed for ${slot}. ` +
    `Our team will contact you if anything changes.`
  );
}

export function translationIsFaithful(
  translated: string,
  ticketId: string,
  slot: string,
): boolean {
  const normalised = normaliseDigits(translated);
  if (!normalised.includes(ticketId)) return false;

  for (const group of normaliseDigits(slot).split(/\D+/).filter(Boolean)) {
    if (!normalised.includes(group)) return false;
  }
  if (digitsOnly(translated).length < digitsOnly(`${ticketId}${slot}`).length) return false;

  return scanReply(translated, { only: ["price", "warranty"] }).length === 0;
}

export async function approveVisit(
  ticketId: string,
  input: ApproveInput,
  overrides: Partial<DispatcherDeps> = {},
): Promise<ApprovalResult> {
  const config = overrides.config ?? getConfig();
  const queue = overrides.queue ?? createQueue(config);
  const found = queue.findByTicketId(ticketId);
  if (!found) throw new DispatcherError(`No ticket ${ticketId} in the queue.`);

  const deps = buildDeps(found.case_id, { ...overrides, config, queue });
  const { ticket } = found;

  if (found.dispatcher_state === "approved") {
    throw new DispatcherError(
      `Ticket ${ticketId} is already confirmed for ${found.confirmed_visit ?? "a visit"} ` +
        `by ${found.dispatcher_name ?? "another dispatcher"}. ` +
        `Reject it first if the visit has to change.`,
    );
  }
  if (found.dispatcher_state !== "pending") {
    throw new DispatcherError(`Ticket ${ticketId} has already been ${found.dispatcher_state}.`);
  }
  if (ticket.status === "needs_info") {
    throw new DispatcherError(
      `Ticket ${ticketId} is still missing information (${ticket.missing_info.join(", ")}). ` +
        `Complete it before confirming a visit.`,
    );
  }
  if (!ticket.customer_verified && input.calledBackToVerify !== true) {
    throw new DispatcherError(
      `Ticket ${ticketId} is from an unverified number. Call the customer back to confirm ` +
        `who they are, then approve with calledBackToVerify: true.`,
    );
  }
  if (!input.dispatcherName.trim()) {
    throw new DispatcherError("A dispatcher name is required: someone owns this confirmation.");
  }

  const slot = formatSlot(input);
  const readable = friendlySlot(input);
  const english = confirmationEnglish(ticketId, readable);
  const caseState = deps.caseStore.load(found.case_id);
  const language = caseState?.replyLanguage ?? ticket.customer_language ?? "en";

  let message = english;
  let usedEnglishFallback = false;

  if (language !== "en") {
    try {
      const translated = await deps.llm.generateStructured<ConfirmationOutput>({
        step: "chat",
        prompt: render(CONFIRMATION_PROMPT, {
          customer_language: language,
          ticket_id: ticketId,
          approved_slot: readable,
        }),
        schema: CONFIRMATION_SCHEMA,
      });

      if (translationIsFaithful(translated.message, ticketId, readable)) {
        message = translated.message;
      } else {
        usedEnglishFallback = true;
        deps.logger.log("confirmation_translation_rejected", {
          ticketId,
          language,
          translated: translated.message,
        });
      }
    } catch (error) {
      usedEnglishFallback = true;
      deps.logger.log("confirmation_translation_failed", {
        ticketId,
        language,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const now = deps.now();
  const approved: TicketEnvelope = {
    ...found,
    dispatcher_state: "approved",
    confirmed_visit: slot,
    dispatcher_name: input.dispatcherName.trim(),
    updated_at: now.toISOString(),
    ticket: {
      ...ticket,
      notes_for_dispatcher: input.calledBackToVerify
        ? `${ticket.notes_for_dispatcher} Identity confirmed by call-back before booking.`.trim()
        : ticket.notes_for_dispatcher,
    },
  };
  deps.queue.replace(approved);

  deps.outbox.append({
    ts: now.toISOString(),
    case_id: found.case_id,
    ticket_id: ticketId,
    to_phone: ticket.contact_phone,
    language: usedEnglishFallback ? "en" : language,
    source: "dispatcher",
    text: message,
    fallback: usedEnglishFallback ? "confirmation_english" : null,
  });

  deps.logger.log("visit_confirmed", {
    ticketId,
    caseId: found.case_id,
    slot,
    dispatcher: approved.dispatcher_name,
    language: usedEnglishFallback ? "en" : language,
    usedEnglishFallback,
  });

  return {
    envelope: approved,
    message,
    language: usedEnglishFallback ? "en" : language,
    english,
    usedEnglishFallback,
  };
}

export function rejectTicket(
  ticketId: string,
  reason: string,
  overrides: Partial<DispatcherDeps> = {},
): TicketEnvelope {
  const config = overrides.config ?? getConfig();
  const queue = overrides.queue ?? createQueue(config);
  const found = queue.findByTicketId(ticketId);
  if (!found) throw new DispatcherError(`No ticket ${ticketId} in the queue.`);
  if (found.dispatcher_state !== "pending") {
    throw new DispatcherError(`Ticket ${ticketId} has already been ${found.dispatcher_state}.`);
  }
  if (!reason.trim()) throw new DispatcherError("A reason is required to reject a ticket.");

  const now = (overrides.now ?? (() => new Date()))();
  const rejected: TicketEnvelope = {
    ...found,
    dispatcher_state: "rejected",
    rejected_reason: reason.trim(),
    updated_at: now.toISOString(),
  };
  queue.replace(rejected);
  return rejected;
}
