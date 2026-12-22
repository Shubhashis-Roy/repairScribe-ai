import fs from "node:fs";
import path from "node:path";

import { round2 } from "./money.ts";
import { OWNER_LABELS, ruleInfo } from "./rules.ts";
import type { BillDirection, TriageGroup, TriageReport, Urgency } from "./types.ts";
import { moneyBasis, textSourceNote, textSummaryLine, urgencyLine } from "./wording.ts";

const DIRECTION_HEADLINES: { direction: BillDirection; label: string }[] = [
  { direction: "held", label: "Bill held - cannot be billed until it is fixed" },
  { direction: "too_low", label: "Bill too low - revenue we are not billing" },
  { direction: "too_high", label: "Bill too high - possible credit if it stands" },
];

const DIRECTION_LABELS: Record<BillDirection, string> = {
  held: "held",
  too_low: "too low",
  too_high: "too high",
  none: "no bill effect",
};

const URGENCY_LABELS: Record<Urgency, string> = {
  today: "TODAY",
  this_week: "this week",
  scheduled: "scheduled",
  monitor: "monitor",
};

function money(value: number, currency: string): string {
  return `${currency} ${round2(value).toFixed(2)}`;
}

export function renderGroupRow(group: TriageGroup, currency: string): string {
  return [
    String(group.rank),
    group.id,
    group.buildingName,
    group.rule,
    String(group.meterCount),
    DIRECTION_LABELS[group.money.direction],
    money(group.money.aedPerNight, currency),
    money(group.money.aedTotal, currency),
    group.money.aedIfBilledUnchecked === null
      ? "-"
      : money(group.money.aedIfBilledUnchecked, currency),
    OWNER_LABELS[group.workOrder.owner],
    group.confidence.replace("_", " "),
    URGENCY_LABELS[group.urgency],
  ].join(" | ");
}

export function textSourceLine(report: TriageReport): string {
  const { text } = report;
  const model = text.enabled && text.model !== null ? ` Model ${text.model}.` : "";
  const version = text.enabled && text.promptVersion !== null ? ` Prompt ${text.promptVersion}.` : "";
  return `${textSummaryLine(text)}${version}${model}`;
}

export function renderSummary(report: TriageReport): string {
  const currency = report.tariff.currency;
  const lines: string[] = [];

  lines.push(`# Morning triage - night of ${report.night}`);
  lines.push("");
  lines.push(
    `Generated ${report.generatedAt} from \`${report.source}\`. Run log: \`logs/${report.runId}.jsonl\`.`,
  );
  lines.push("");
  lines.push(
    `**Nothing here has been sent.** Every work order below is a draft. A person approves, ` +
      `edits or rejects each one before it leaves this file.`,
  );
  lines.push("");

  if (report.text.summaryParagraph !== null) {
    lines.push(report.text.summaryParagraph);
    lines.push("");
  }

  lines.push(`## At a glance`);
  lines.push("");
  lines.push(
    `- ${report.totals.flagRows} flag rows across ${report.totals.meters} meters, grouped into ` +
      `${report.totals.groups} jobs.`,
  );
  lines.push("");
  for (const { direction, label } of DIRECTION_HEADLINES) {
    const total = report.totals.byDirection[direction];
    lines.push(
      `- **${label}:** ${money(total.aedPerNight, currency)} a night, ` +
        `${money(total.aedTotal, currency)} so far ` +
        `(${total.groups} job(s), ${total.meters} meter(s)).`,
    );
  }
  const noEffect = report.groups.filter((g) => g.money.direction === "none");
  lines.push(
    `- **No bill effect:** ${noEffect.length} job(s), ranked last; ` +
      `${noEffect.filter((g) => g.urgency === "today").length} of them still need action today.`,
  );
  if (report.totals.aedIfBilledUnchecked !== null) {
    lines.push(
      `- **If tonight's register faults were billed unchecked:** ` +
        `${money(report.totals.aedIfBilledUnchecked, currency)} across ` +
        `${report.groups.filter((g) => g.money.aedIfBilledUnchecked !== null).length} job(s). ` +
        `A negative figure means the bill would come out as a credit.`,
    );
  }
  if (report.infoNotes.length > 0) {
    lines.push(
      `- **No action needed:** ${report.infoNotes.length} flag(s) the night's own readings ` +
        `explain away. Listed below so nobody chases them.`,
    );
  }
  lines.push(`- **Text:** ${textSourceLine(report)}`);
  lines.push("");

  lines.push(`## Ranked jobs`);
  lines.push("");
  lines.push(
    `| Rank | Group | Building | Rule | Meters | Bill | ${currency}/night | ${currency} total | ` +
      `If billed unchecked | Owner | Confidence | Urgency |`,
  );
  lines.push(`| ---: | --- | --- | --- | ---: | --- | ---: | ---: | ---: | --- | --- | --- |`);
  for (const group of report.groups) {
    lines.push(`| ${renderGroupRow(group, currency)} |`);
  }
  lines.push("");

  lines.push(`## Work orders (drafts)`);
  lines.push("");
  const moneyByMeter = new Map(report.money.map((part) => [part.meterId, part]));

  for (const group of report.groups) {
    const order = group.workOrder;
    lines.push(`### ${group.rank}. ${order.title}`);
    lines.push("");
    lines.push(`- **Owner:** ${OWNER_LABELS[order.owner]}`);
    lines.push(`- **Urgency:** ${urgencyLine(group, currency)}`);
    lines.push(`- **Where:** ${order.where}`);
    lines.push(`- **What has gone wrong:** ${group.causeText ?? group.cause}`);
    lines.push(`- **Rule:** ${group.rule} - ${ruleInfo(group.rule).plain} (${group.severity})`);
    lines.push(`- **Why it matters:** ${order.whyItMatters}`);
    if (group.money.aedIfBilledUnchecked !== null) {
      lines.push(
        `- **If billed unchecked:** ${money(group.money.aedIfBilledUnchecked, currency)} ` +
          `would go out on tonight's figures. That is what the hold is preventing.`,
      );
    }
    lines.push(`- **Confidence:** ${group.confidence.replace("_", " ")} - ${group.confidenceReason}`);
    const basis = moneyBasis(
      group,
      group.meterIds.flatMap((id) => {
        const part = moneyByMeter.get(id);
        return part === undefined ? [] : [part];
      }),
      report.tariff,
    );
    lines.push(`- **How the money was worked out:** ${basis.summary.join(" ")}`);
    lines.push(`- **Why these meters are together:** ${group.links.join("; ")}`);
    if (group.calloutNote) lines.push(`- **Dashboard call-out:** ${group.calloutNote}`);
    for (const note of group.notes) lines.push(`- **Note:** ${note}`);
    lines.push(`- **What to check:**`);
    for (const check of order.whatToCheck) lines.push(`  - ${check}`);
    lines.push(`- **Status:** ${order.status} - awaiting human review`);
    const note = textSourceNote(group, report.text);
    lines.push(
      order.textSource === "ai"
        ? `- **Text:** written by the model, checked against this job's facts.`
        : `- **Text:** standard wording.${note === null ? "" : ` _${note}_`}`,
    );
    lines.push("");
  }

  if (report.infoNotes.length > 0) {
    lines.push(`## No action needed`);
    lines.push("");
    lines.push(`Flags the night's own readings explain. No work order, nobody sent.`);
    lines.push("");
    for (const note of report.infoNotes) {
      lines.push(
        `- **${note.buildingName}, ${note.rule}, ${note.meterCount} meter(s) ` +
          `(${note.meterIds.join(", ")}) - ${note.headline}.** ${note.detail}`,
      );
    }
    lines.push("");
  }

  if (report.calloutChecks.length > 0) {
    lines.push(`## Against the dashboard's own call-outs`);
    lines.push("");
    for (const check of report.calloutChecks) lines.push(`- ${check}`);
    lines.push("");
  }

  if (report.inputNotes.length > 0) {
    lines.push(`## Notes on the input files`);
    lines.push("");
    for (const note of report.inputNotes) lines.push(`- ${note}`);
    lines.push("");
  }

  lines.push(`## How the money was worked out`);
  lines.push("");
  for (const assumption of report.assumptions) lines.push(`- ${assumption}`);
  lines.push("");

  return `${lines.join("\n")}\n`;
}

export interface WrittenReport {
  dir: string;
  jsonFile: string;
  summaryFile: string;
}

export function writeReport(outRoot: string, report: TriageReport): WrittenReport {
  const dir = path.join(outRoot, report.night);
  fs.mkdirSync(dir, { recursive: true });

  const jsonFile = path.join(dir, "triage.json");
  const summaryFile = path.join(dir, "summary.md");

  fs.writeFileSync(jsonFile, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  fs.writeFileSync(summaryFile, renderSummary(report), "utf8");

  return { dir, jsonFile, summaryFile };
}
