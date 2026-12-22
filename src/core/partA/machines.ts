import type { CaseState } from "./caseState.ts";
import type { Machine, Repo } from "./repo.ts";

export const EQUIPMENT_KINDS: { kind: string; words: string[] }[] = [
  { kind: "cold room", words: ["cold room", "coldroom", "cold-room", "cold store", "chiller room", "freezer room", "walk-in"] },
  { kind: "freezer", words: ["freezer", "deep freeze"] },
  { kind: "chiller", words: ["chiller"] },
  { kind: "air conditioning unit", words: ["air conditioner", "air-conditioner", "air conditioning", "ac unit", "split ac", "split unit", "packaged ac", "vrf", "fcu", "ahu", "air handling"] },
  { kind: "air compressor", words: ["compressor", "compressed air", "air dryer"] },
  { kind: "ice machine", words: ["ice machine", "ice maker"] },
];

export function kindOf(text: string): { kind: string; words: string[] } | null {
  const haystack = text.toLowerCase();
  for (const entry of EQUIPMENT_KINDS) {
    if (entry.words.some((word) => haystack.includes(word))) return entry;
  }
  return null;
}

const SHORT_AC = /(^|[^a-z])a\.?\s?c\.?([^a-z]|$)/i;

function describedBy(state: CaseState): string {
  return [state.facts.machineDescription, state.facts.machineType, ...state.facts.symptoms]
    .filter(Boolean)
    .join(" ");
}

function machineIsKind(machine: Machine, kind: { words: string[] }): boolean {
  const type = machine.type.toLowerCase().replace(/-/g, " ");
  return kind.words.some((word) => type.includes(word.replace(/-/g, " ")));
}

export function compactSerial(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function serialStatedByCustomer(state: CaseState, serial: string): boolean {
  const target = compactSerial(serial);
  if (target.length < 4) return false;

  const spoken = [
    ...state.originalMessages,
    ...state.attachments.map((attachment) => attachment.transcript_original ?? ""),
    ...state.attachments.map((attachment) => attachment.transcript_en ?? ""),
  ];
  return spoken.some((text) => compactSerial(text).includes(target));
}

export function serialReadFromPhoto(state: CaseState, serial: string): boolean {
  const target = compactSerial(serial);
  if (target.length < 4) return false;

  return state.attachments.some(
    (attachment) =>
      attachment.type === "image" &&
      attachment.serialRead != null &&
      compactSerial(attachment.serialRead) === target,
  );
}

export function candidateMachines(state: CaseState, repo: Repo): Machine[] {
  if (!state.verified || !state.customerId) return [];

  const theirs = repo.listMachinesForCustomer(state.customerId);
  const onSite = state.facts.siteId
    ? theirs.filter((machine) => machine.site_id === state.facts.siteId)
    : theirs;

  const described = describedBy(state);
  const kind = kindOf(described) ?? (SHORT_AC.test(described) ? kindOf("split ac") : null);
  if (!kind) return onSite;

  const fitting = onSite.filter((machine) => machineIsKind(machine, kind));
  return fitting.length > 0 ? fitting : onSite;
}

const MAX_CHOICES = 4;

const JOINER: Record<string, string> = {
  en: "or",
  ar: "\u0623\u0648",
  hi: "\u092F\u093E",
  ur: "\u06CC\u0627",
};

export function describeChoices(machines: Machine[], language = "en"): string {
  const options = machines
    .slice(0, MAX_CHOICES)
    .map((machine) =>
      language === "en"
        ? `the ${machine.type} at ${machine.location_in_site}`
        : machine.location_in_site,
    );

  if (options.length <= 1) return options[0] ?? "";
  const last = options[options.length - 1] as string;
  return `${options.slice(0, -1).join(", ")}, ${JOINER[language] ?? JOINER.en} ${last}`;
}
