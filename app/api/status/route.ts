import { getConfig, missingApiKey } from "@/src/core/shared/config.ts";
import { createClock, deskStatus, formatDubai } from "@/src/core/partA/hours.ts";
import { failed, ok } from "../_lib/http.ts";

export async function GET(): Promise<Response> {
  try {
    const config = getConfig();
    const now = createClock(config.nowOverride).now();
    return ok({
      llmMode: config.llmMode,
      model: config.geminiModel,
      apiKeyMissing: missingApiKey(config),
      simulatedNow: config.nowOverride ? formatDubai(now) : null,
      now: formatDubai(now),
      deskStatus: deskStatus(now),
    });
  } catch (error) {
    return failed(error, "Could not read the configuration");
  }
}
