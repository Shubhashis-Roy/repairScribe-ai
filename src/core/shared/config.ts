import path from "node:path";

export type LlmMode = "live" | "record" | "replay";

export type LlmStep = "transcribe" | "vision" | "chat" | "ticket" | "triage";

export const LLM_STEPS: LlmStep[] = ["transcribe", "vision", "chat", "ticket", "triage"];

export interface Config {
  llmMode: LlmMode;
  geminiApiKey: string;
  geminiModel: string;
  geminiFallbackModel: string;
  models: Record<LlmStep, string>;
  timeoutMs: number;
  maxRetries: number;
  maxRequestsPerMinute: number;
  nowOverride: string;
  paths: {
    sampleData: string;
    data: string;
    logs: string;
    recordings: string;
  };
}

type Env = Record<string, string | undefined>;

const LLM_MODES: LlmMode[] = ["live", "record", "replay"];
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_RPM = 14;

const STEP_ENV_VARS: Record<LlmStep, string> = {
  transcribe: "MODEL_TRANSCRIBE",
  vision: "MODEL_VISION",
  chat: "MODEL_CHAT",
  ticket: "MODEL_TICKET",
  triage: "MODEL_TRIAGE",
};

export const EMERGENCY_LINE = "+971 4 000 0000";

export class ConfigError extends Error {
  constructor(problems: string[]) {
    super(
      `Invalid environment:\n  - ${problems.join("\n  - ")}\n` +
        `Copy .env.example to .env and fill it in.`,
    );
    this.name = "ConfigError";
  }
}

function readPositiveInt(
  env: Env,
  name: string,
  fallback: number,
  problems: string[],
): number {
  const raw = env[name]?.trim();
  if (!raw) return fallback;

  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    problems.push(`${name} must be a positive number, got "${raw}"`);
    return fallback;
  }
  return value;
}

function buildConfig(env: Env, rootDir: string): Config {
  const problems: string[] = [];

  const llmMode = (env.LLM_MODE?.trim() || "live") as LlmMode;
  if (!LLM_MODES.includes(llmMode)) {
    problems.push(`LLM_MODE must be one of ${LLM_MODES.join(" | ")}, got "${env.LLM_MODE}"`);
  }

  const geminiApiKey = env.GEMINI_API_KEY?.trim() ?? "";

  const geminiModel = env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const models = Object.fromEntries(
    LLM_STEPS.map((step) => [step, env[STEP_ENV_VARS[step]]?.trim() || geminiModel]),
  ) as Record<LlmStep, string>;

  const timeoutMs = readPositiveInt(env, "LLM_TIMEOUT_MS", DEFAULT_TIMEOUT_MS, problems);
  const maxRetries = readPositiveInt(env, "LLM_MAX_RETRIES", DEFAULT_MAX_RETRIES, problems);
  const maxRequestsPerMinute = readPositiveInt(env, "LLM_MAX_RPM", DEFAULT_RPM, problems);

  const nowOverride = env.REPAIRSCRIBE_NOW?.trim() ?? "";
  if (nowOverride && Number.isNaN(Date.parse(nowOverride))) {
    problems.push(`REPAIRSCRIBE_NOW must be an ISO 8601 date-time, got "${nowOverride}"`);
  }

  if (problems.length > 0) throw new ConfigError(problems);

  return {
    llmMode,
    geminiApiKey,
    geminiModel,
    geminiFallbackModel: env.GEMINI_FALLBACK_MODEL?.trim() || "",
    models,
    timeoutMs,
    maxRetries,
    maxRequestsPerMinute,
    nowOverride,
    paths: {
      sampleData: path.join(rootDir, "sample_data"),
      data: path.join(rootDir, "data"),
      logs: path.join(rootDir, "logs"),
      recordings: path.join(rootDir, "recordings"),
    },
  };
}

export function missingApiKey(config: Pick<Config, "llmMode" | "geminiApiKey">): boolean {
  return config.llmMode !== "replay" && !config.geminiApiKey;
}

export function missingApiKeyMessage(config: Pick<Config, "llmMode">): string {
  return (
    `GEMINI_API_KEY is not set, so no AI call can be made in LLM_MODE=${config.llmMode}. ` +
    `Add a key to .env, or set LLM_MODE=replay.`
  );
}

export function assertApiKey(config: Config): void {
  if (missingApiKey(config)) throw new ConfigError([missingApiKeyMessage(config)]);
}

let cached: Config | null = null;

export function getConfig(): Config {
  cached ??= buildConfig(process.env, process.cwd());
  return cached;
}

export function resetConfigForTests(): void {
  cached = null;
}

export const __testing = { buildConfig };
