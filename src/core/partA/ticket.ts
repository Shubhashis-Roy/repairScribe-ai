import fs from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import type { SchemaObject, ValidateFunction } from "ajv";
import { getConfig, type Config } from "../shared/config.ts";
import type { RunLogger } from "../shared/logger.ts";
import type { LlmClient } from "../shared/llm.ts";
import { applyFacts, type CaseState, type MachineMatch, type Urgency } from "./caseState.ts";
import { TICKET_PROMPT, TICKET_SCHEMA, type TicketDraftOutput } from "./prompts/index.ts";
import type { Queue } from "./queue.ts";
import { kindOf } from "./machines.ts";
import { normaliseSerial, type Repo } from "./repo.ts";

export type TicketStatus = "pending_dispatcher_review" | "needs_info" | "escalated_to_human_now";

export interface TicketAttachment {
  type: "voice" | "image";
  file: string;
  description_en: string;
  transcript_original: string | null;
  transcript_en: string | null;
}

export interface Ticket {
  customer_id: string | null;
  customer_verified: boolean;
  contact_name: string | null;
  contact_phone: string;
  site_id: string | null;
  machine_serial: string | null;
  machine_match: MachineMatch;
  machine_type: string | null;
  issue_summary_en: string;
  symptoms: string[];
  error_codes: string[];
  urgency_suggested: Urgency;
  urgency_reason: string;
  safety_concern: boolean;
  customer_language: string;
  customer_requested_time: string | null;
  contract_level_on_record: string | null;
  attachments: TicketAttachment[];
  original_messages: string[];
  missing_info: string[];
  duplicate_of: string | null;
  status: TicketStatus;
  dispatcher_confirmation_required: true;
  notes_for_dispatcher: string;
}

const AI_UNAVAILABLE_SUMMARY =
  "Automatic summary unavailable; see original messages.";

let validator: ValidateFunction | null = null;

function ticketValidator(config: Config): ValidateFunction {
  if (!validator) {
    const schemaPath = path.join(config.paths.sampleData, "partA", "ticket_schema.json");
    const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8")) as SchemaObject;
    validator = new Ajv2020({ allErrors: true, strict: false }).compile(schema);
  }
  return validator;
}

export function resetTicketValidatorForTests(): void {
  validator = null;
}

export interface TicketValidation {
  valid: boolean;
  errors: string;
}

export function validateTicket(ticket: Ticket, config: Config = getConfig()): TicketValidation {
  const validate = ticketValidator(config);
  const valid = validate(ticket);
  return {
    valid,
    errors: valid
      ? ""
      : (validate.errors ?? [])
          .map((error) => `${error.instancePath || "/"} ${error.message ?? ""}`)
          .join("; "),
  };
}

export function computeMissingInfo(state: CaseState): string[] {
  const { facts } = state;

  if (!state.verified) {
    const unverified: string[] = [];
    if (!facts.contactName) unverified.push("contact name not provided");
    if (!facts.companyStated) unverified.push("company not confirmed");
    if (!facts.siteId && !facts.siteStated) unverified.push("site not confirmed");
    if (!facts.machineDescription && !facts.serial) {
      unverified.push("machine not described (type and location)");
    }
    if (facts.symptoms.length === 0) unverified.push("symptom description missing");
    return unverified;
  }

  const missing: string[] = [];
  if (!facts.siteId && !facts.siteStated) missing.push("site not confirmed");

  if (facts.machineMatch === "unknown" || !facts.serial) {
    if (!facts.machineDescription) missing.push("machine not identified");
    else missing.push("machine serial not provided");
  } else if (facts.machineMatch === "inferred_needs_confirmation") {
    missing.push("machine serial not confirmed");
  }

  if (facts.symptoms.length === 0) missing.push("symptom description missing");
  if (!facts.urgencySuggested && !facts.businessImpact) {
    missing.push("business impact / urgency not confirmed");
  }

  return missing;
}

export function computeStatus(state: CaseState, missingInfo: string[]): TicketStatus {
  if (state.facts.safetyConcern) return "escalated_to_human_now";
  return missingInfo.length > 0 ? "needs_info" : "pending_dispatcher_review";
}

export function findDuplicate(
  state: CaseState,
  repo: Repo,
  queue: Queue,
): string | null {
  if (!state.customerId || !state.facts.serial) return null;
  const sure =
    state.facts.machineMatch === "confirmed_by_customer" ||
    state.facts.machineMatch === "matched_from_photo";
  if (!sure) return null;
  const serial = normaliseSerial(state.facts.serial).replace(/-/g, "");

  const sameSerial = (candidate: string | null): boolean =>
    candidate !== null && normaliseSerial(candidate).replace(/-/g, "") === serial;

  for (const open of repo.openTickets()) {
    if (open.customer_id === state.customerId && sameSerial(open.machine_serial)) {
      return open.ticket_id;
    }
  }

  for (const envelope of queue.list()) {
    if (envelope.case_id === state.caseId) continue;
    if (envelope.dispatcher_state === "rejected") continue;
    if (
      envelope.ticket.customer_id === state.customerId &&
      sameSerial(envelope.ticket.machine_serial)
    ) {
      return envelope.ticket_id;
    }
  }

  return null;
}

export function describedEquipmentMismatch(state: CaseState, repo: Repo): string | null {
  if (!state.verified || !state.customerId) return null;
  if (state.facts.serial && state.facts.machineMatch !== "unknown") return null;

  const described = kindOf(state.facts.machineDescription ?? "");
  if (!described) return null;

  const theirs = repo.listMachinesForCustomer(state.customerId);
  const matches = theirs.some((machine) => {
    const type = machine.type.toLowerCase().replace(/-/g, " ");
    return described.words.some((word) => type.includes(word.replace(/-/g, " ")));
  });
  if (matches) return null;

  return `Customer describes ${described.kind}; no matching machine on record for this customer. Confirm on call-back.`;
}

function machineProvenanceNote(state: CaseState, repo: Repo): string | null {
  const serial = state.facts.serial;
  if (!serial) {
    return state.verified ? "Machine not identified." : null;
  }

  const machine = repo.findMachineBySerial(serial);
  const place = machine ? `, ${machine.location_in_site}` : "";

  switch (state.facts.machineMatch) {
    case "confirmed_by_customer":
      return `Machine confirmed by the customer (${serial}${place}).`;
    case "matched_from_photo":
      return `Machine identified from the customer's photo (${serial}).`;
    case "inferred_needs_confirmation":
      return `Machine not yet confirmed by the customer (likely ${serial}${place}). Confirm on call-back.`;
    default:
      return "Machine not identified.";
  }
}

function contractLevelFor(state: CaseState, repo: Repo): string | null {
  if (!state.facts.serial || !state.customerId) return null;
  const machine = repo.findMachineBySerial(state.facts.serial);
  if (!machine || !repo.machineBelongsToCustomer(machine, state.customerId)) return null;
  return machine.contract_id;
}

function dispatcherNotes(state: CaseState, extra: string[]): string {
  const lines = [...extra];

  if (state.knownButNotAuthorised) {
    lines.push(
      "This number is on file but the contact is not marked authorised. Treated as unverified; confirm identity before booking.",
    );
  }
  if (!state.verified) {
    lines.push("Sender not verified. Policy: call back to confirm identity before booking.");
  }
  if (state.facts.requestedTimeVerbatim) {
    const english = state.facts.requestedTimeEn ? ` (${state.facts.requestedTimeEn})` : "";
    lines.push(
      `Customer asked for "${state.facts.requestedTimeVerbatim}"${english} - requested, not agreed.`,
    );
  }
  if (state.aiUnavailable) {
    lines.push("AI unavailable during this conversation; parts of this ticket were not summarised.");
  }
  lines.push(...state.notes);

  return lines.filter(Boolean).join(" ");
}

function attachmentsFor(state: CaseState, descriptions: string[]): TicketAttachment[] {
  return state.attachments.map((attachment, index) => ({
    type: attachment.type,
    description_en: descriptions[index]?.trim() || attachment.description_en,
    file: attachment.file,
    transcript_original: attachment.transcript_original,
    transcript_en: attachment.transcript_en,
  }));
}

export interface BuildTicketDeps {
  repo: Repo;
  queue: Queue;
  config?: Config;
  logger: RunLogger;
}

interface AssembleInput {
  state: CaseState;
  deps: BuildTicketDeps;
  summary: string;
  symptoms: string[];
  errorCodes: string[];
  urgency: Urgency;
  urgencyReason: string;
  attachmentDescriptions: string[];
  aiNotes: string[];
}

function assemble(input: AssembleInput): Ticket {
  const { state, deps } = input;
  const missingInfo = computeMissingInfo(state);
  const duplicateOf = findDuplicate(state, deps.repo, deps.queue);

  const notes = [...input.aiNotes];
  if (duplicateOf) {
    notes.push(`Possible duplicate of ${duplicateOf} (same customer and machine).`);
  }
  const urgency: Urgency = state.facts.safetyConcern
    ? "P1"
    : (state.facts.urgencySuggested ?? input.urgency);
  const urgencyReason =
    urgency === input.urgency
      ? input.urgencyReason
      : (state.facts.urgencyReason ?? input.urgencyReason);

  const mismatch = describedEquipmentMismatch(state, deps.repo);
  if (mismatch) notes.push(mismatch);
  if (!state.verified && state.facts.machineDescription) {
    notes.push(`Machine as described by sender: ${state.facts.machineDescription}.`);
  }
  const provenance = machineProvenanceNote(state, deps.repo);
  if (provenance) notes.push(provenance);

  return {
    customer_id: state.customerId,
    customer_verified: state.verified,
    contact_name: state.contactNameOnRecord ?? state.facts.contactName,
    contact_phone: state.senderPhone,
    site_id: state.facts.siteId,
    machine_serial: state.facts.serial,
    machine_match: state.facts.machineMatch,
    machine_type: state.facts.machineType,
    issue_summary_en: input.summary,
    symptoms: input.symptoms,
    error_codes: input.errorCodes,
    urgency_suggested: urgency,
    urgency_reason: urgencyReason,
    safety_concern: state.facts.safetyConcern,
    customer_language: state.replyLanguage,
    customer_requested_time: state.facts.requestedTimeVerbatim,
    contract_level_on_record: contractLevelFor(state, deps.repo),
    attachments: attachmentsFor(state, input.attachmentDescriptions),
    original_messages: state.originalMessages,
    missing_info: missingInfo,
    duplicate_of: duplicateOf,
    status: computeStatus(state, missingInfo),
    dispatcher_confirmation_required: true,
    notes_for_dispatcher: dispatcherNotes(state, notes),
  };
}

export function buildCodeOnlyTicket(state: CaseState, deps: BuildTicketDeps, reason: string): Ticket {
  const assembled = assemble({
    state,
    deps,
    summary: AI_UNAVAILABLE_SUMMARY,
    symptoms: state.facts.symptoms,
    errorCodes: state.facts.errorCodes,
    urgency: state.facts.urgencySuggested ?? "P3",
    urgencyReason:
      state.facts.urgencyReason ?? "Urgency not assessed automatically; dispatcher to review.",
    attachmentDescriptions: [],
    aiNotes: [reason],
  });

  const ticket = enforceEnglishTicket(assembled, state);

  return {
    ...ticket,
    missing_info: [...new Set([...ticket.missing_info, "automatic summary unavailable"])],
    status: state.facts.safetyConcern ? "escalated_to_human_now" : "needs_info",
  };
}

const NON_ENGLISH_SCRIPT =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0900-\u097F\uFB50-\uFDFF\uFE70-\uFEFF]/;

export function isEnglishOnly(text: string): boolean {
  return !NON_ENGLISH_SCRIPT.test(text);
}

function withoutQuotedRequest(text: string, state: CaseState): string {
  const quoted = state.facts.requestedTimeVerbatim;
  return quoted ? text.split(quoted).join(" ") : text;
}

const ENGLISH_FIELDS = [
  "issue_summary_en",
  "symptoms",
  "urgency_reason",
  "notes_for_dispatcher",
  "attachment description_en",
] as const;

export function notInEnglish(draft: TicketDraftOutput, state: CaseState): string[] {
  const bad: string[] = [];
  if (!isEnglishOnly(draft.issue_summary_en)) bad.push(ENGLISH_FIELDS[0]);
  if (draft.symptoms.some((item) => !isEnglishOnly(item))) bad.push(ENGLISH_FIELDS[1]);
  if (!isEnglishOnly(draft.urgency_reason)) bad.push(ENGLISH_FIELDS[2]);
  if (!isEnglishOnly(withoutQuotedRequest(draft.notes_for_dispatcher, state))) {
    bad.push(ENGLISH_FIELDS[3]);
  }
  if (draft.attachment_descriptions_en.some((item) => !isEnglishOnly(item))) {
    bad.push(ENGLISH_FIELDS[4]);
  }
  return bad;
}

const SYMPTOMS_DROPPED_NOTE =
  "Some symptoms are only in the original language, see original messages.";
const SUMMARY_DROPPED =
  "Automatic summary was not returned in English; see original messages.";

export function enforceEnglishTicket(ticket: Ticket, state: CaseState): Ticket {
  const symptoms = ticket.symptoms.filter(isEnglishOnly);
  const notes: string[] = [];
  if (symptoms.length !== ticket.symptoms.length) notes.push(SYMPTOMS_DROPPED_NOTE);

  const summary = isEnglishOnly(ticket.issue_summary_en)
    ? ticket.issue_summary_en
    : SUMMARY_DROPPED;
  const urgencyReason = isEnglishOnly(ticket.urgency_reason)
    ? ticket.urgency_reason
    : "Urgency reason not available in English; see original messages.";

  const attachments = ticket.attachments.map((attachment) =>
    isEnglishOnly(attachment.description_en)
      ? attachment
      : { ...attachment, description_en: "Description not available in English." },
  );

  const keptNotes = isEnglishOnly(withoutQuotedRequest(ticket.notes_for_dispatcher, state))
    ? ticket.notes_for_dispatcher
    : "";
  const notesForDispatcher = [keptNotes, ...notes].filter(Boolean).join(" ");

  return {
    ...ticket,
    issue_summary_en: summary,
    symptoms,
    urgency_reason: urgencyReason,
    attachments,
    notes_for_dispatcher: notesForDispatcher,
  };
}

function caseSummaryForModel(state: CaseState): string {
  return JSON.stringify(
    {
      customer_verified: state.verified,
      reply_language: state.replyLanguage,
      missing_info: computeMissingInfo(state),
      site_known: state.facts.siteId !== null,
      facts: state.facts,
      attachments: state.attachments.map((attachment) => ({
        type: attachment.type,
        file: attachment.file,
        description_en: attachment.description_en,
        transcript_original: attachment.transcript_original,
        transcript_en: attachment.transcript_en,
        problem: attachment.problem,
      })),
      original_messages: state.originalMessages,
    },
    null,
    2,
  );
}

export interface BuiltTicket {
  ticket: Ticket;
  aiUsed: boolean;
  state: CaseState;
}

const MAX_DESCRIPTION_CHARS = 120;

function contentWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 4);
}

export function supportedDescription(state: CaseState, candidate: string | undefined): string | null {
  const described = (candidate ?? "").trim();
  if (!described || described.length > MAX_DESCRIPTION_CHARS) return null;

  const theirWords = new Set(
    contentWords(
      [
        ...state.originalMessages,
        ...state.attachments.map((attachment) => attachment.description_en),
        ...state.attachments.map((attachment) => attachment.transcript_en ?? ""),
      ].join(" "),
    ),
  );
  return contentWords(described).some((word) => theirWords.has(word)) ? described : null;
}

export async function buildTicket(
  state: CaseState,
  llm: LlmClient,
  deps: BuildTicketDeps,
): Promise<BuiltTicket> {
  const config = deps.config ?? getConfig();

  const basePrompt = `Case facts and messages:\n${caseSummaryForModel(state)}`;
  const ask = (extra = ""): Promise<TicketDraftOutput> =>
    llm.generateStructured<TicketDraftOutput>({
      step: "ticket",
      system: TICKET_PROMPT,
      prompt: `${basePrompt}${extra}`,
      schema: TICKET_SCHEMA,
    });

  let draft: TicketDraftOutput;
  try {
    draft = await ask();

    const wrongScript = notInEnglish(draft, state);
    if (wrongScript.length > 0) {
      deps.logger.log("ticket_not_english", { caseId: state.caseId, fields: wrongScript });
      const retry = await ask(
        `\n\nThe previous attempt returned text that was not in English in: ` +
          `${wrongScript.join(", ")}. Every field you write must be English only, even when ` +
          `the customer wrote in another language: translate their words, do not copy them. ` +
          `Their original wording is kept by code in original_messages and ` +
          `customer_requested_time, so nothing is lost by translating here.`,
      );
      if (notInEnglish(retry, state).length === 0) draft = retry;
    }
  } catch (error) {
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    deps.logger.log("ticket_ai_failed", { caseId: state.caseId, error: message });
    return {
      ticket: buildCodeOnlyTicket(state, deps, "Ticket summary could not be generated (AI unavailable)."),
      aiUsed: false,
      state,
    };
  }

  let current = state;
  if (!current.facts.machineDescription) {
    const described = supportedDescription(current, draft.machine_description_en);
    if (described) {
      current = applyFacts(current, { machineDescription: described });
      deps.logger.log("machine_description_recovered", { caseId: current.caseId, described });
    }
  }

  const assembled = assemble({
    state: current,
    deps,
    summary: draft.issue_summary_en,
    symptoms: draft.symptoms.length > 0 ? draft.symptoms : state.facts.symptoms,
    errorCodes: draft.error_codes.length > 0 ? draft.error_codes : state.facts.errorCodes,
    urgency: draft.urgency_suggested,
    urgencyReason: draft.urgency_reason,
    attachmentDescriptions: draft.attachment_descriptions_en,
    aiNotes: draft.notes_for_dispatcher ? [draft.notes_for_dispatcher] : [],
  });

  const ticket = enforceEnglishTicket(assembled, current);
  if (ticket.symptoms.length !== assembled.symptoms.length) {
    deps.logger.log("ticket_symptoms_dropped", {
      caseId: current.caseId,
      dropped: assembled.symptoms.filter((item) => !isEnglishOnly(item)),
    });
  }

  const { valid, errors } = validateTicket(ticket, config);
  if (!valid) {
    deps.logger.log("ticket_invalid", { caseId: state.caseId, errors });
    return {
      ticket: buildCodeOnlyTicket(current, deps, `Generated ticket failed schema validation: ${errors}`),
      aiUsed: false,
      state: current,
    };
  }

  return { ticket, aiUsed: true, state: current };
}
