import fs from "node:fs";
import path from "node:path";
import { getConfig, type Config } from "../shared/config.ts";
import type { ChatTurn } from "../shared/provider.ts";
import { DEFAULT_LANGUAGE, normaliseLanguageCode } from "./language.ts";

export type MachineMatch =
  | "confirmed_by_customer"
  | "matched_from_photo"
  | "inferred_needs_confirmation"
  | "unknown";

export type Urgency = "P1" | "P2" | "P3" | "P4";

export interface CaseFacts {
  contactName: string | null;
  companyStated: string | null;
  siteId: string | null;
  siteStated: string | null;
  serial: string | null;
  machineMatch: MachineMatch;
  machineType: string | null;
  machineDescription: string | null;
  symptoms: string[];
  errorCodes: string[];
  sinceWhen: string | null;
  requestedTimeVerbatim: string | null;
  requestedTimeEn: string | null;
  businessImpact: string | null;
  urgencySuggested: Urgency | null;
  urgencyReason: string | null;
  safetyConcern: boolean;
}

export interface CaseAttachment {
  type: "voice" | "image";
  file: string;
  description_en: string;
  transcript_original: string | null;
  transcript_en: string | null;
  serialRead?: string | null;
  problem: string | null;
}

export interface InboundRecord {
  ts: string;
  kind: "text" | "voice" | "image";
  text: string;
  file: string | null;
}

export interface CaseState {
  caseId: string;
  senderPhone: string;
  verified: boolean;
  knownButNotAuthorised: boolean;
  customerId: string | null;
  contactNameOnRecord: string | null;
  recordLanguage: string | null;
  replyLanguage: string;
  facts: CaseFacts;
  attachments: CaseAttachment[];
  originalMessages: string[];
  inbox: InboundRecord[];
  history: ChatTurn[];
  ticketId: string | null;
  turnCount: number;
  notes: string[];
  aiUnavailable: boolean;
  outsideHoursNotified: boolean;
  emergencyLineSentFor: string | null;
  machineChoicesOffered: string[];
  createdAt: string;
  updatedAt: string;
}

export function emptyFacts(): CaseFacts {
  return {
    contactName: null,
    companyStated: null,
    siteId: null,
    siteStated: null,
    serial: null,
    machineMatch: "unknown",
    machineType: null,
    machineDescription: null,
    symptoms: [],
    errorCodes: [],
    sinceWhen: null,
    requestedTimeVerbatim: null,
    requestedTimeEn: null,
    businessImpact: null,
    urgencySuggested: null,
    urgencyReason: null,
    safetyConcern: false,
  };
}

export interface CreateCaseInput {
  caseId: string;
  senderPhone: string;
  verified: boolean;
  knownButNotAuthorised: boolean;
  customerId: string | null;
  contactNameOnRecord: string | null;
  recordLanguage: string | null;
  now: Date;
}

export function createCase(input: CreateCaseInput): CaseState {
  const timestamp = input.now.toISOString();
  return {
    caseId: input.caseId,
    senderPhone: input.senderPhone,
    verified: input.verified,
    knownButNotAuthorised: input.knownButNotAuthorised,
    customerId: input.customerId,
    contactNameOnRecord: input.contactNameOnRecord,
    recordLanguage: input.recordLanguage,
    replyLanguage: normaliseLanguageCode(input.recordLanguage) ?? DEFAULT_LANGUAGE,
    facts: emptyFacts(),
    attachments: [],
    originalMessages: [],
    inbox: [],
    history: [],
    ticketId: null,
    turnCount: 0,
    notes: [],
    aiUnavailable: false,
    outsideHoursNotified: false,
    emergencyLineSentFor: null,
    machineChoicesOffered: [],
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function mergeList(existing: string[], incoming: string[] | undefined): string[] {
  if (!incoming?.length) return existing;
  const seen = new Set(existing.map((item) => item.trim().toLowerCase()));
  const merged = [...existing];
  for (const item of incoming) {
    const value = item.trim();
    if (!value || seen.has(value.toLowerCase())) continue;
    seen.add(value.toLowerCase());
    merged.push(value);
  }
  return merged;
}

export interface FactPatch {
  contactName?: string | null;
  companyStated?: string | null;
  siteId?: string | null;
  siteStated?: string | null;
  serial?: string | null;
  machineMatch?: MachineMatch;
  machineType?: string | null;
  machineDescription?: string | null;
  symptoms?: string[];
  errorCodes?: string[];
  sinceWhen?: string | null;
  requestedTimeVerbatim?: string | null;
  requestedTimeEn?: string | null;
  businessImpact?: string | null;
  urgencySuggested?: Urgency | null;
  urgencyReason?: string | null;
  safetyConcern?: boolean;
}

function pick<T>(incoming: T | null | undefined, existing: T): T {
  if (incoming === undefined || incoming === null) return existing;
  if (typeof incoming === "string" && incoming.trim() === "") return existing;
  return incoming;
}

export function applyFacts(state: CaseState, patch: FactPatch): CaseState {
  const facts: CaseFacts = {
    ...state.facts,
    contactName: pick(patch.contactName, state.facts.contactName),
    companyStated: pick(patch.companyStated, state.facts.companyStated),
    siteId: pick(patch.siteId, state.facts.siteId),
    siteStated: pick(patch.siteStated, state.facts.siteStated),
    serial: pick(patch.serial, state.facts.serial),
    machineMatch: patch.machineMatch ?? state.facts.machineMatch,
    machineType: pick(patch.machineType, state.facts.machineType),
    machineDescription: pick(patch.machineDescription, state.facts.machineDescription),
    symptoms: mergeList(state.facts.symptoms, patch.symptoms),
    errorCodes: mergeList(state.facts.errorCodes, patch.errorCodes),
    sinceWhen: pick(patch.sinceWhen, state.facts.sinceWhen),
    requestedTimeVerbatim: pick(
      patch.requestedTimeVerbatim,
      state.facts.requestedTimeVerbatim,
    ),
    requestedTimeEn: pick(patch.requestedTimeEn, state.facts.requestedTimeEn),
    businessImpact: pick(patch.businessImpact, state.facts.businessImpact),
    urgencySuggested: pick(patch.urgencySuggested, state.facts.urgencySuggested),
    urgencyReason: pick(patch.urgencyReason, state.facts.urgencyReason),
    safetyConcern: state.facts.safetyConcern || patch.safetyConcern === true,
  };

  return { ...state, facts };
}

export function addAttachment(state: CaseState, attachment: CaseAttachment): CaseState {
  return { ...state, attachments: [...state.attachments, attachment] };
}

export function addOriginalMessage(state: CaseState, text: string): CaseState {
  if (!text.trim()) return state;
  return { ...state, originalMessages: [...state.originalMessages, text] };
}

export function addInbound(state: CaseState, record: InboundRecord): CaseState {
  return { ...state, inbox: [...state.inbox, record] };
}

export function addTurn(state: CaseState, turn: ChatTurn): CaseState {
  return { ...state, history: [...state.history, turn] };
}

export function setReplyLanguage(state: CaseState, language: string): CaseState {
  return { ...state, replyLanguage: language };
}

export function addNote(state: CaseState, note: string): CaseState {
  if (state.notes.includes(note)) return state;
  return { ...state, notes: [...state.notes, note] };
}

export function markAiUnavailable(state: CaseState): CaseState {
  return { ...state, aiUnavailable: true };
}

export function markOutsideHoursNotified(state: CaseState): CaseState {
  return { ...state, outsideHoursNotified: true };
}

export function markEmergencyLineSent(state: CaseState, signature: string): CaseState {
  return { ...state, emergencyLineSentFor: signature };
}

export function offerMachineChoices(state: CaseState, serials: string[]): CaseState {
  return { ...state, machineChoicesOffered: serials };
}

export function countTurn(state: CaseState): CaseState {
  return { ...state, turnCount: state.turnCount + 1 };
}

export function setTicketId(state: CaseState, ticketId: string): CaseState {
  return { ...state, ticketId };
}

export function caseIdFromPhone(phone: string): string {
  return `case-${phone.replace(/[^A-Za-z0-9]/g, "")}`;
}

export interface CaseStore {
  load: (caseId: string) => CaseState | null;
  save: (state: CaseState, now: Date) => CaseState;
  reset: (caseId: string) => void;
  fileFor: (caseId: string) => string;
  list: () => CaseState[];
}

function safeName(caseId: string): string {
  const cleaned = caseId.replace(/[^A-Za-z0-9_-]/g, "");
  if (!cleaned) throw new Error(`Unusable case id: "${caseId}"`);
  return cleaned;
}

export function createCaseStore(config: Config = getConfig()): CaseStore {
  const dir = path.join(config.paths.data, "cases");

  function fileFor(caseId: string): string {
    return path.join(dir, `${safeName(caseId)}.json`);
  }

  return {
    fileFor,

    load(caseId) {
      const file = fileFor(caseId);
      if (!fs.existsSync(file)) return null;
      const loaded = JSON.parse(fs.readFileSync(file, "utf8")) as CaseState;
      return {
        ...loaded,
        inbox: loaded.inbox ?? [],
        machineChoicesOffered: loaded.machineChoicesOffered ?? [],
        emergencyLineSentFor: loaded.emergencyLineSentFor ?? null,
      };
    },

    save(state, now) {
      const updated: CaseState = { ...state, updatedAt: now.toISOString() };
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(fileFor(state.caseId), `${JSON.stringify(updated, null, 2)}\n`, "utf8");
      return updated;
    },

    reset(caseId) {
      fs.rmSync(fileFor(caseId), { force: true });
    },

    list() {
      if (!fs.existsSync(dir)) return [];
      return fs
        .readdirSync(dir)
        .filter((name) => name.endsWith(".json"))
        .map((name) => JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")) as CaseState);
    },
  };
}
