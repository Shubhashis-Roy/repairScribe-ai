import fs from "node:fs";
import path from "node:path";

import { round2 } from "./money.ts";
import { OWNER_LABELS, ruleInfo } from "./rules.ts";
import { moneyBasis, textSourceNote, urgencyLine, type MoneyBasis } from "./wording.ts";
import type {
  BillDirection,
  Confidence,
  InfoNote,
  Owner,
  TextStats,
  TriageGroup,
  TriageReport,
  Urgency,
} from "./types.ts";

export type ReviewAction = "approve" | "edit" | "reject";
export type ReviewStatus = "pending" | "approved" | "edited_approved" | "rejected";

export const REVIEW_STATUSES: ReviewStatus[] = [
  "pending",
  "approved",
  "edited_approved",
  "rejected",
];

export const STATUS_LABELS: Record<ReviewStatus, string> = {
  pending: "pending",
  approved: "approved - not sent",
  edited_approved: "edited - approved - not sent",
  rejected: "rejected",
};

export const DECISION_LABELS: Record<ReviewStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  edited_approved: "Edited and approved",
  rejected: "Rejected",
};

export const REVIEW_TIMEZONE = "Asia/Dubai";

export function formatDecisionTime(iso: string): string {
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return iso;
  const day = new Intl.DateTimeFormat("en-GB", {
    timeZone: REVIEW_TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(when);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: REVIEW_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(when);
  return `${day}, ${time} Dubai time`;
}

export function decisionLine(decision: ReviewDecision): string {
  return `${DECISION_LABELS[decision.status]} by ${decision.reviewer}, ${formatDecisionTime(decision.at)}`;
}

export class ReviewError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReviewError";
  }
}

export interface ReviewDecision {
  seq: number;
  groupId: string;
  action: ReviewAction;
  status: ReviewStatus;
  reviewer: string;
  at: string;
  reason: string | null;
  editedText: string | null;
  originalText: string | null;
}

export interface ReviewFile {
  version: 1;
  night: string;
  history: ReviewDecision[];
}

export interface DecisionInput {
  groupId: string;
  action: ReviewAction;
  reviewer: string;
  reason?: string;
  text?: string;
  now?: Date;
}

export function partBDataRoot(cwd: string = process.cwd()): string {
  return path.join(cwd, "data", "partB");
}

export function triageFile(root: string, night: string): string {
  return path.join(root, night, "triage.json");
}

export function reviewFilePath(root: string, night: string): string {
  return path.join(root, night, "review.json");
}

export function listNights(root: string): string[] {
  if (!fs.existsSync(root)) return [];
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(triageFile(root, entry.name)))
    .map((entry) => entry.name)
    .sort((a, b) => b.localeCompare(a));
}

export function latestNight(root: string): string | null {
  return listNights(root)[0] ?? null;
}

export function readTriage(root: string, night: string): TriageReport {
  const file = triageFile(root, night);
  if (!fs.existsSync(file)) {
    throw new ReviewError(`No triage for ${night}. Run: npm run triage`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    throw new ReviewError(
      `${file} is not readable JSON (${error instanceof Error ? error.message : String(error)}).`,
    );
  }
  const report = parsed as TriageReport;
  if (!Array.isArray(report.groups)) {
    throw new ReviewError(`${file} does not look like a triage report.`);
  }
  return report;
}

export function readReview(root: string, night: string): ReviewFile {
  const file = reviewFilePath(root, night);
  if (!fs.existsSync(file)) return { version: 1, night, history: [] };

  const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as ReviewFile;
  if (!Array.isArray(parsed.history)) {
    throw new ReviewError(`${file} does not look like a review file.`);
  }
  return { version: 1, night, history: parsed.history };
}

function writeReview(root: string, night: string, file: ReviewFile): void {
  const dir = path.join(root, night);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(reviewFilePath(root, night), `${JSON.stringify(file, null, 2)}\n`, "utf8");
}

export function workOrderText(group: TriageGroup): string {
  const order = group.workOrder;
  return [
    order.title,
    "",
    `Where: ${order.where}`,
    "",
    `Why it matters: ${order.whyItMatters}`,
    "",
    "What to check:",
    ...order.whatToCheck.map((check) => `- ${check}`),
  ].join("\n");
}

export interface ReviewMeter {
  meterId: string;
  unit: string;
  floor: number;
  gatewayId: string;
  nightsInARow: number;
  firstFlaggedNight: string;
}

export interface ReviewEntry {
  seq: number;
  line: string;
  reason: string | null;
  editedText: string | null;
  originalText: string | null;
}

function entryOf(decision: ReviewDecision): ReviewEntry {
  return {
    seq: decision.seq,
    line: decisionLine(decision),
    reason: decision.reason,
    editedText: decision.editedText,
    originalText: decision.originalText,
  };
}

export interface ReviewGroupView {
  id: string;
  rank: number;
  title: string;
  buildingName: string;
  rule: string;
  rulePlain: string;
  severity: string;
  owner: Owner;
  ownerLabel: string;
  urgency: Urgency;
  direction: BillDirection;
  aedPerNight: number;
  aedTotal: number;
  aedIfBilledUnchecked: number | null;
  confidence: Confidence;
  meterCount: number;
  textSource: "template" | "ai";
  textNote: string | null;
  urgencyLine: string;
  moneyBasis: MoneyBasis;
  status: ReviewStatus;
  statusLabel: string;
  decision: ReviewDecision | null;
  decisionLine: string | null;
  earlier: ReviewEntry[];
  meters: ReviewMeter[];
  group: TriageGroup;
  draftText: string;
}

export interface ReviewView {
  night: string;
  nights: string[];
  generatedAt: string;
  runId: string;
  tariff: TriageReport["tariff"];
  totals: TriageReport["totals"];
  assumptions: string[];
  inputNotes: string[];
  calloutChecks: string[];
  text: TextStats;
  infoNotes: InfoNote[];
  groups: ReviewGroupView[];
  counts: Record<ReviewStatus, number>;
  orphanedDecisions: number;
}

export function decisionsFor(file: ReviewFile, groupId: string): ReviewDecision[] {
  return file.history
    .filter((decision) => decision.groupId === groupId)
    .sort((a, b) => a.seq - b.seq);
}

export function currentDecision(file: ReviewFile, groupId: string): ReviewDecision | null {
  const decisions = decisionsFor(file, groupId);
  return decisions[decisions.length - 1] ?? null;
}

export function buildView(
  report: TriageReport,
  file: ReviewFile,
  nights: string[] = [],
): ReviewView {
  const meterById = new Map(report.meters.map((meter) => [meter.meterId, meter]));
  const moneyByMeter = new Map(report.money.map((part) => [part.meterId, part]));

  const groups: ReviewGroupView[] = report.groups.map((group) => {
    const decisions = decisionsFor(file, group.id);
    const decision = decisions[decisions.length - 1] ?? null;
    const status: ReviewStatus = decision?.status ?? "pending";
    return {
      id: group.id,
      rank: group.rank,
      title: group.workOrder.title,
      buildingName: group.buildingName,
      rule: group.rule,
      rulePlain: ruleInfo(group.rule).plain,
      severity: group.severity,
      owner: group.workOrder.owner,
      ownerLabel: OWNER_LABELS[group.workOrder.owner],
      urgency: group.urgency,
      direction: group.money.direction,
      aedPerNight: round2(group.money.aedPerNight),
      aedTotal: round2(group.money.aedTotal),
      aedIfBilledUnchecked:
        group.money.aedIfBilledUnchecked === null ? null : round2(group.money.aedIfBilledUnchecked),
      confidence: group.confidence,
      meterCount: group.meterCount,
      textSource: group.textSource,
      textNote: textSourceNote(group, report.text),
      urgencyLine: urgencyLine(group, report.tariff.currency),
      moneyBasis: moneyBasis(
        group,
        group.meterIds.flatMap((id) => {
          const part = moneyByMeter.get(id);
          return part === undefined ? [] : [part];
        }),
        report.tariff,
      ),
      meters: group.meterIds.flatMap((meterId) => {
        const meter = meterById.get(meterId);
        return [
          {
            meterId,
            unit: meter?.unit ?? "",
            floor: meter?.floor ?? 0,
            gatewayId: meter?.gatewayId ?? "",
            nightsInARow: meter?.nightsInARow ?? 0,
            firstFlaggedNight: meter?.firstFlaggedNight ?? "",
          },
        ];
      }),
      status,
      statusLabel: STATUS_LABELS[status],
      decision,
      decisionLine: decision === null ? null : decisionLine(decision),
      earlier: decisions.slice(0, -1).reverse().map(entryOf),
      group,
      draftText: workOrderText(group),
    };
  });

  const counts: Record<ReviewStatus, number> = {
    pending: 0,
    approved: 0,
    edited_approved: 0,
    rejected: 0,
  };
  for (const group of groups) counts[group.status] += 1;

  const known = new Set(report.groups.map((group) => group.id));
  const orphaned = new Set(
    file.history.filter((entry) => !known.has(entry.groupId)).map((entry) => entry.groupId),
  );

  return {
    night: report.night,
    nights,
    generatedAt: report.generatedAt,
    runId: report.runId,
    tariff: report.tariff,
    totals: report.totals,
    assumptions: report.assumptions,
    inputNotes: report.inputNotes,
    calloutChecks: report.calloutChecks,
    text: report.text,
    infoNotes: report.infoNotes,
    groups,
    counts,
    orphanedDecisions: orphaned.size,
  };
}

export interface ReviewFilter {
  owner?: string;
  status?: string;
}

export function matchesFilter(group: ReviewGroupView, filter: ReviewFilter): boolean {
  const owner = filter.owner ?? "";
  const status = filter.status ?? "";
  if (owner !== "" && group.owner !== owner) return false;
  if (status !== "" && group.status !== status) return false;
  return true;
}

export function loadView(root: string, night?: string): ReviewView | null {
  const nights = listNights(root);
  const chosen = night ?? nights[0];
  if (chosen === undefined) return null;
  if (!nights.includes(chosen)) {
    throw new ReviewError(`No triage for ${chosen}. Run: npm run triage`);
  }
  return buildView(readTriage(root, chosen), readReview(root, chosen), nights);
}

const STATUS_FOR: Record<ReviewAction, ReviewStatus> = {
  approve: "approved",
  edit: "edited_approved",
  reject: "rejected",
};

function requireText(value: string | undefined, message: string): string {
  const text = (value ?? "").trim();
  if (text === "") throw new ReviewError(message);
  return text;
}

export function recordDecision(
  root: string,
  night: string,
  input: DecisionInput,
): { file: ReviewFile; decision: ReviewDecision; view: ReviewView } {
  const report = readTriage(root, night);
  const group = report.groups.find((candidate) => candidate.id === input.groupId);
  if (group === undefined) {
    throw new ReviewError(`There is no job "${input.groupId}" in the triage for ${night}.`);
  }

  const reviewer = requireText(
    input.reviewer,
    "Type your name in this job's box before recording a decision.",
  );

  let reason: string | null = null;
  let editedText: string | null = null;
  let originalText: string | null = null;

  if (input.action === "reject") {
    reason = requireText(input.reason, "A rejection needs a reason: say what is wrong with it.");
  } else if (input.action === "edit") {
    editedText = requireText(input.text, "The edited work order cannot be empty.");
    originalText = workOrderText(group);
    if (editedText === originalText) {
      throw new ReviewError(`The text has not been changed. Use Approve to accept the draft.`);
    }
  }

  const file = readReview(root, night);
  const decision: ReviewDecision = {
    seq: file.history.length + 1,
    groupId: input.groupId,
    action: input.action,
    status: STATUS_FOR[input.action],
    reviewer,
    at: (input.now ?? new Date()).toISOString(),
    reason,
    editedText,
    originalText,
  };

  const saved: ReviewFile = { version: 1, night, history: [...file.history, decision] };
  writeReview(root, night, saved);

  return { file: saved, decision, view: buildView(report, saved, listNights(root)) };
}
