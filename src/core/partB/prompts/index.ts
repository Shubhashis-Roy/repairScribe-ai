import { promptFingerprint } from "../../shared/promptVersion.ts";
import { SUMMARY_SCHEMA, TRIAGE_BATCH_SCHEMA, TRIAGE_SYSTEM, triagePrompt, summaryPrompt } from "./triage.ts";

export * from "./triage.ts";

const FINGERPRINT_INPUTS = {
  system: TRIAGE_SYSTEM,
  triage: { prompt: triagePrompt([]), schema: TRIAGE_BATCH_SCHEMA },
  summary: { prompt: summaryPrompt({}), schema: SUMMARY_SCHEMA },
};

export const PROMPT_VERSION = promptFingerprint(FINGERPRINT_INPUTS);
