import { EMERGENCY_LINE } from "../shared/config.ts";
import { applyFacts, addNote, type CaseState, type Urgency } from "./caseState.ts";
import { fallbackMessage } from "./fallbacks.ts";
import { digitsOnly, normaliseDigits } from "./guardrails.ts";

const DIRECT_RISK = [
  "smoke",
  "smoking",
  "burning smell",
  "burnt smell",
  "smell of burning",
  "burning",
  "sparks",
  "sparking",
  "fire",
  "flames",
  "gas smell",
  "smell of gas",
  "gas leak",
  "refrigerant leak",
  "refrigerant smell",
  "ammonia smell",
  "electric shock",
  "shock from",
  "dhuan",
  "dhuaan",
  "dhooan",
  "jalne ki bu",
  "jalne ki boo",
  "jal raha",
  "aag lag",
  "chingari",
  "gas ki bu",
  "gas leak ho",
  "karant",
  "دخان",
  "رائحة احتراق",
  "رائحة حريق",
  "حريق",
  "شرر",
  "تسرب غاز",
  "رائحة غاز",
  "تسرب فريون",
  "صعقة كهربائية",
  "धुआं",
  "धुआँ",
  "जलने की",
  "आग लग",
  "चिंगारी",
  "गैस की",
  "गैस रिसाव",
  "करंट",
  "دھواں",
  "جلنے کی بو",
  "آگ لگ",
  "چنگاری",
  "گیس کی بو",
  "گیس لیک",
  "کرنٹ",
];

const WATER_WORDS = ["water", "leaking water", "paani", "ماء", "مياه", "تسرب ماء", "पानी", "پانی"];
const ELECTRICAL_WORDS = [
  "electric",
  "electrical",
  "wiring",
  "panel",
  "socket",
  "breaker",
  "bijli",
  "كهرباء",
  "كهربائي",
  "لوحة كهرباء",
  "बिजली",
  "बिजली के",
  "بجلی",
];

function containsAny(haystack: string, needles: string[]): string | null {
  for (const needle of needles) {
    if (haystack.includes(needle.toLowerCase())) return needle;
  }
  return null;
}

export function detectSafetyKeyword(text: string): string | null {
  const haystack = text.toLowerCase();

  const direct = containsAny(haystack, DIRECT_RISK);
  if (direct) return direct;

  const water = containsAny(haystack, WATER_WORDS);
  const electrical = containsAny(haystack, ELECTRICAL_WORDS);
  if (water && electrical) return `${water} + ${electrical}`;

  return null;
}

export function mentionsSafetyRisk(texts: string[]): string | null {
  for (const text of texts) {
    const hit = detectSafetyKeyword(text);
    if (hit) return hit;
  }
  return null;
}

export function safetySignature(texts: string[], flaggedByModel: boolean): string {
  const found = new Set<string>();
  for (const text of texts) {
    const hit = detectSafetyKeyword(text);
    if (hit) found.add(hit);
  }
  const words = [...found].sort().join(",");
  return `${words || "none"}${flaggedByModel ? "|reported" : ""}`;
}

export function applySafetyRules(state: CaseState, texts: string[]): CaseState {
  const keyword = mentionsSafetyRisk(texts);
  const flaggedByModel = state.facts.safetyConcern;

  if (!keyword && !flaggedByModel) return state;

  let next = applyFacts(state, {
    safetyConcern: true,
    urgencySuggested: "P1",
    urgencyReason:
      state.facts.urgencyReason ??
      (keyword
        ? `Possible safety risk: customer mentioned "${keyword}".`
        : "Possible safety risk reported during the conversation."),
  });

  next = applyFacts(next, { urgencySuggested: "P1" });

  if (keyword) {
    next = addNote(next, `Safety wording in the customer's message ("${keyword}") - raised to P1.`);
  }
  return next;
}

export function needsEmergencyLine(options: {
  safetyConcern: boolean;
  urgency: Urgency | null;
  deskClosed: boolean;
}): boolean {
  if (options.safetyConcern) return true;
  return options.urgency === "P1" && options.deskClosed;
}

export function containsEmergencyLine(text: string, line: string = EMERGENCY_LINE): boolean {
  return digitsOnly(text).includes(digitsOnly(line));
}

export function ensureSafetyMessage(
  reply: string,
  language: string,
  line: string = EMERGENCY_LINE,
): string {
  if (containsEmergencyLine(reply, line)) return reply;
  return `${reply.trim()}\n\n${fallbackMessage("safety_message", language, { line })}`;
}

export function ensureEmergencyLine(
  reply: string,
  language: string,
  line: string = EMERGENCY_LINE,
): string {
  if (containsEmergencyLine(reply, line)) return reply;
  return `${reply.trim()}\n\n${fallbackMessage("emergency_line_note", language, { line })}`;
}

export const __testing = { DIRECT_RISK, WATER_WORDS, ELECTRICAL_WORDS, normaliseDigits };
