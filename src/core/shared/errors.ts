export class LlmError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class LLMUnavailableError extends LlmError {}

export class LLMQuotaError extends LlmError {}

export class LLMInvalidOutputError extends LlmError {}

export class RecordingMissingError extends LlmError {}

export class LLMNotConfiguredError extends LlmError {}

export interface ProviderFailure {
  kind: "unavailable" | "quota" | "other";
  status?: number;
  retryAfterMs?: number;
  message: string;
}

const DAILY_QUOTA_HINTS = [
  "perday",
  "per day",
  "requests per day",
  "daily limit",
  "generaterequestsperdaype",
];

function parseRetryAfterMs(text: string): number | undefined {
  const retryDelay = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i.exec(text);
  if (retryDelay?.[1]) return Number(retryDelay[1]) * 1000;

  const retryAfter = /retry-after"?\s*:\s*"?(\d+)/i.exec(text);
  if (retryAfter?.[1]) return Number(retryAfter[1]) * 1000;

  return undefined;
}

export function classifyProviderError(error: unknown): ProviderFailure {
  const message = error instanceof Error ? error.message : String(error);
  const status =
    typeof error === "object" && error !== null && "status" in error
      ? Number((error as { status: unknown }).status)
      : undefined;
  const haystack = message.toLowerCase();

  if (status === 429 || haystack.includes("resource_exhausted")) {
    const isDaily = DAILY_QUOTA_HINTS.some((hint) => haystack.includes(hint));
    return {
      kind: isDaily ? "quota" : "unavailable",
      status: 429,
      retryAfterMs: parseRetryAfterMs(message),
      message,
    };
  }

  if (status !== undefined && status >= 500) {
    return { kind: "unavailable", status, retryAfterMs: parseRetryAfterMs(message), message };
  }

  if (
    status === undefined &&
    (error instanceof TypeError ||
      haystack.includes("fetch failed") ||
      haystack.includes("network") ||
      haystack.includes("econnreset") ||
      haystack.includes("etimedout") ||
      haystack.includes("socket hang up") ||
      haystack.includes("timed out") ||
      haystack.includes("aborted"))
  ) {
    return { kind: "unavailable", message };
  }

  return { kind: "other", status, message };
}
