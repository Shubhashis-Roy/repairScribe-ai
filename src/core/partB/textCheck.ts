import { RULE_IDS } from "./rules.ts";
import type { Confidence } from "./types.ts";

const IDENTIFIER = /\b[A-Z]{1,5}-[A-Z0-9][A-Z0-9-]{0,14}\b/g;
const NUMBER = /\d[\d,]*(?:\.\d+)?/g;
const COUNTED = /(\d[\d,]*)\s+(meters?|units?|flats?|floors?)\b/gi;

const CERTAINTY: { pattern: RegExp; label: string }[] = [
  { pattern: /\bdefinitely\b/i, label: '"definitely"' },
  { pattern: /\bcertainly\b/i, label: '"certainly"' },
  { pattern: /\bwithout (a )?doubt\b/i, label: '"without doubt"' },
  { pattern: /\bno doubt\b/i, label: '"no doubt"' },
  { pattern: /\bobviously\b/i, label: '"obviously"' },
  { pattern: /\bclearly (shows|caused|means|indicates)\b/i, label: '"clearly shows"' },
  { pattern: /\bwe know (that )?(the|this|it)\b/i, label: '"we know that"' },
  { pattern: /\bconfirms? that\b/i, label: '"confirms that"' },
  { pattern: /\bproves?\b/i, label: '"proves"' },
  { pattern: /\bthis (is|was) caused by\b/i, label: '"this is caused by"' },
  { pattern: /\bthe cause is (?!not\b|unclear\b|unknown\b)/i, label: '"the cause is ..."' },
  { pattern: /\bmust (be|have been) (the|a|caused)\b/i, label: '"must be"' },
  { pattern: /\bguaranteed\b/i, label: '"guaranteed"' },
];

const UNCERTAINTY =
  /\b(cannot tell|can't tell|cannot be sure|cannot say|cannot confirm|cannot be certain|not certain|do not know|don't know|does not say|not clear|unclear|unknown|may be|might be|could be|either)\b/i;

export interface TextCheckFacts {
  packet: unknown;
  confidence: Confidence;
  counts?: { meters?: number; units?: number; floors?: number };
  otherBuildingNames?: string[];
}

export interface TextCheckResult {
  ok: boolean;
  problems: string[];
}

function walk(value: unknown, onString: (text: string) => void, onNumber: (value: number) => void): void {
  if (typeof value === "string") onString(value);
  else if (typeof value === "number") onNumber(value);
  else if (Array.isArray(value)) for (const item of value) walk(item, onString, onNumber);
  else if (value !== null && typeof value === "object") {
    for (const item of Object.values(value)) walk(item, onString, onNumber);
  }
}

export interface AllowedFacts {
  identifiers: Set<string>;
  prefixes: Set<string>;
  numbers: number[];
  rules: Set<string>;
}

function prefixOf(token: string): string {
  const hyphen = token.indexOf("-");
  return hyphen === -1 ? token : token.slice(0, hyphen);
}

export function looksLikeIdentifier(token: string, prefixes: Set<string>): boolean {
  return /\d/.test(token) || prefixes.has(prefixOf(token));
}

export function allowedFrom(packet: unknown): AllowedFacts {
  const identifiers = new Set<string>();
  const prefixes = new Set<string>();
  const numbers: number[] = [];
  const rules = new Set<string>();

  const takeString = (text: string): void => {
    for (const match of text.matchAll(IDENTIFIER)) {
      identifiers.add(match[0]);
      prefixes.add(prefixOf(match[0]));
    }
    const upper = text.toUpperCase();
    for (const rule of RULE_IDS) {
      if (new RegExp(`\\b${rule}\\b`).test(upper)) rules.add(rule);
    }
    const withoutIdentifiers = upper.replace(IDENTIFIER, " ");
    for (const match of withoutIdentifiers.matchAll(NUMBER)) {
      numbers.push(Number(match[0].replace(/,/g, "")));
    }
  };

  walk(packet, takeString, (value) => numbers.push(value));
  return { identifiers, prefixes, numbers: numbers.map((value) => Math.abs(value)), rules };
}

function numberIsKnown(written: string, allowed: number[]): boolean {
  const cleaned = written.replace(/,/g, "");
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return false;
  const dot = cleaned.indexOf(".");
  const decimals = dot === -1 ? 0 : cleaned.length - dot - 1;
  const tolerance = 0.5 * 10 ** -decimals + 1e-9;
  return allowed.some((candidate) => Math.abs(candidate - value) <= tolerance);
}

export function checkText(texts: string[], facts: TextCheckFacts): TextCheckResult {
  const allowed = allowedFrom(facts.packet);
  const problems: string[] = [];
  const seen = new Set<string>();
  const add = (problem: string): void => {
    if (seen.has(problem)) return;
    seen.add(problem);
    problems.push(problem);
  };

  const joined = texts.filter((text) => text.trim() !== "").join("\n");
  if (joined.trim() === "") {
    return { ok: false, problems: ["The text was empty."] };
  }
  const upper = joined.toUpperCase();

  for (const match of upper.matchAll(IDENTIFIER)) {
    if (!looksLikeIdentifier(match[0], allowed.prefixes)) continue;
    if (!allowed.identifiers.has(match[0])) {
      add(`"${match[0]}" is not in the facts for this group. Only use identifiers from the facts.`);
    }
  }

  for (const rule of RULE_IDS) {
    if (new RegExp(`\\b${rule}\\b`).test(upper) && !allowed.rules.has(rule)) {
      add(`Rule ${rule} is not one of the rules in these facts.`);
    }
  }

  const prose = upper.replace(IDENTIFIER, " ");
  for (const match of prose.matchAll(NUMBER)) {
    if (!numberIsKnown(match[0], allowed.numbers)) {
      add(`The number ${match[0]} is not in the facts. Every figure must come from them.`);
    }
  }

  const counts = facts.counts ?? {};
  for (const match of joined.matchAll(COUNTED)) {
    const written = Number((match[1] ?? "").replace(/,/g, ""));
    const noun = (match[2] ?? "").toLowerCase();
    const expected = noun.startsWith("meter")
      ? counts.meters
      : noun.startsWith("floor")
        ? counts.floors
        : counts.units;
    if (expected !== undefined && written !== expected) {
      add(`The text says "${match[0]}" but the facts say ${expected}.`);
    }
  }

  for (const name of facts.otherBuildingNames ?? []) {
    if (new RegExp(`\\b${name.toUpperCase()}\\b`).test(upper)) {
      add(`"${name}" is a different building. This job is not in it.`);
    }
  }

  if (facts.confidence === "cannot_tell" || facts.confidence === "low") {
    for (const { pattern, label } of CERTAINTY) {
      if (pattern.test(joined)) {
        add(`Confidence is ${facts.confidence}, so ${label} is too certain. Say what the data does and does not show.`);
      }
    }
  }
  if (facts.confidence === "cannot_tell" && !UNCERTAINTY.test(joined)) {
    add(
      `Confidence is cannot_tell, so the text has to say plainly that we cannot tell from this ` +
        `data which cause it is.`,
    );
  }

  return { ok: problems.length === 0, problems };
}
