export const SUPPORTED_LANGUAGES = ["en", "ar", "hi", "ur"] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: SupportedLanguage = "en";

const DEVANAGARI = /[ऀ-ॿ]/;
const ARABIC_SCRIPT = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;
const URDU_ONLY = /[ٹڈڑںھےہۃگچپژ]/;

export function normaliseLanguageCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const code = raw.trim().toLowerCase().split(/[-_]/)[0] ?? "";
  if (!code || code === "unknown" || code === "und" || code === "zxx") return null;
  if (code.length === 3) {
    const threeToTwo: Record<string, string> = {
      eng: "en",
      ara: "ar",
      hin: "hi",
      urd: "ur",
    };
    return threeToTwo[code] ?? code;
  }
  return code.length === 2 ? code : null;
}

export function detectScriptLanguage(text: string): "ar" | "hi" | "ur" | null {
  if (DEVANAGARI.test(text)) return "hi";
  if (ARABIC_SCRIPT.test(text)) return URDU_ONLY.test(text) ? "ur" : "ar";
  return null;
}

export interface LanguageSignals {
  text?: string | null;
  reported?: string | null;
  previous?: string | null;
  recordPreference?: string | null;
}

export function resolveReplyLanguage(signals: LanguageSignals): string {
  const fromScript = signals.text ? detectScriptLanguage(signals.text) : null;
  return (
    fromScript ??
    normaliseLanguageCode(signals.reported) ??
    normaliseLanguageCode(signals.previous) ??
    normaliseLanguageCode(signals.recordPreference) ??
    DEFAULT_LANGUAGE
  );
}

export function isSupportedLanguage(code: string): code is SupportedLanguage {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(code);
}
