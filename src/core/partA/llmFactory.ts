import path from "node:path";
import { getConfig } from "../shared/config.ts";
import { createLlmClient, type LlmClient } from "../shared/llm.ts";
import { createRunLogger, type RunLogger } from "../shared/logger.ts";
import { createRateLimiter, type RateLimiter } from "../shared/rate-limit.ts";
import { createRecordingStore, type RecordingStore } from "../shared/replay.ts";
import { PROMPT_VERSION } from "./prompts/index.ts";

let limiter: RateLimiter | null = null;
let store: RecordingStore | null = null;

export interface CaseLlm {
  client: LlmClient;
  logger: RunLogger;
}

export function caseLogFile(caseId: string): string {
  return path.join(getConfig().paths.logs, `${caseId}.jsonl`);
}

export function createCaseLlm(caseId: string): CaseLlm {
  const config = getConfig();
  limiter ??= createRateLimiter({ maxPerMinute: config.maxRequestsPerMinute });
  store ??= createRecordingStore(config.paths.recordings);

  const logger = createRunLogger(config.paths.logs, caseId);

  const client = createLlmClient({
    config,
    promptVersion: PROMPT_VERSION,
    logger,
    rateLimiter: limiter,
    store,
  });

  return { client, logger };
}

export function resetLlmFactoryForTests(): void {
  limiter = null;
  store = null;
}
