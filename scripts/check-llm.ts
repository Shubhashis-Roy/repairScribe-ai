import "dotenv/config";
import { assertApiKey, getConfig } from "../src/core/shared/config.ts";
import { getLlmClient } from "../src/core/shared/llm.ts";

async function main(): Promise<void> {
  const config = getConfig();
  assertApiKey(config);
  const { models, geminiFallbackModel, llmMode } = config;
  console.log(
    `LLM_MODE=${llmMode}  chat model=${models.chat}  fallback=${geminiFallbackModel || "(none)"}`,
  );

  const reply = await getLlmClient().generateText({ step: "chat", prompt: "Reply with OK" });
  console.log(`Reply: ${reply.trim()}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : error);
  process.exitCode = 1;
});
