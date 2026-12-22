import { GoogleGenAI } from "@google/genai";
import type { Content, FunctionDeclaration, Part } from "@google/genai";
import type {
  ChatTurn,
  LlmProvider,
  ProviderRequest,
  ProviderResult,
  ToolCall,
} from "./provider.ts";

function toParts(turn: Extract<ChatTurn, { role: "user" }>): Part[] {
  const parts: Part[] = [];
  if (turn.text) parts.push({ text: turn.text });
  for (const file of turn.files ?? []) {
    parts.push({
      inlineData: {
        mimeType: file.mimeType,
        data: Buffer.from(file.bytes).toString("base64"),
      },
    });
  }
  return parts;
}

function toContents(turns: ChatTurn[]): Content[] {
  return turns.map((turn): Content => {
    switch (turn.role) {
      case "user":
        return { role: "user", parts: toParts(turn) };
      case "model": {
        const parts: Part[] = [];
        if (turn.text) {
          parts.push(
            turn.textThoughtSignature
              ? { text: turn.text, thoughtSignature: turn.textThoughtSignature }
              : { text: turn.text },
          );
        }
        for (const call of turn.toolCalls ?? []) {
          const part: Part = { functionCall: { name: call.name, args: call.args } };
          if (call.thoughtSignature) part.thoughtSignature = call.thoughtSignature;
          parts.push(part);
        }
        return { role: "model", parts };
      }
      case "tool":
        return {
          role: "user",
          parts: turn.results.map((result) => ({
            functionResponse: {
              name: result.name,
              response: { result: result.result } as Record<string, unknown>,
            },
          })),
        };
    }
  });
}

interface ReadParts {
  text: string | null;
  toolCalls: ToolCall[];
  textThoughtSignature?: string;
}

function readParts(parts: Part[] | undefined): ReadParts {
  const texts: string[] = [];
  const toolCalls: ToolCall[] = [];
  let textThoughtSignature: string | undefined;

  for (const part of parts ?? []) {
    if (part.functionCall?.name) {
      const call: ToolCall = {
        name: part.functionCall.name,
        args: part.functionCall.args ?? {},
      };
      if (part.thoughtSignature) call.thoughtSignature = part.thoughtSignature;
      toolCalls.push(call);
      continue;
    }

    if (typeof part.text === "string" && part.thought !== true) {
      texts.push(part.text);
      textThoughtSignature ??= part.thoughtSignature;
    }
  }

  const text = texts.length > 0 ? texts.join("") : null;
  return textThoughtSignature ? { text, toolCalls, textThoughtSignature } : { text, toolCalls };
}

function toFunctionDeclarations(request: ProviderRequest): FunctionDeclaration[] | undefined {
  if (!request.tools?.length) return undefined;
  return request.tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parametersJsonSchema: tool.parameters,
  }));
}

export function createGeminiProvider(apiKey: string): LlmProvider {
  const ai = new GoogleGenAI({ apiKey });

  return {
    name: "gemini",

    async generate(request: ProviderRequest): Promise<ProviderResult> {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort(new Error(`LLM call timed out after ${request.timeoutMs}ms`));
      }, request.timeoutMs);

      try {
        const declarations = toFunctionDeclarations(request);
        const response = await ai.models.generateContent({
          model: request.model,
          contents: toContents(request.turns),
          config: {
            abortSignal: controller.signal,
            httpOptions: { timeout: request.timeoutMs },
            ...(request.system ? { systemInstruction: request.system } : {}),
            ...(request.responseSchema
              ? {
                  responseMimeType: "application/json",
                  responseJsonSchema: request.responseSchema,
                }
              : {}),
            ...(declarations
              ? {
                  tools: [{ functionDeclarations: declarations }],
                  automaticFunctionCalling: { disable: true },
                }
              : {}),
          },
        });

        const read = readParts(response.candidates?.[0]?.content?.parts);

        return {
          ...read,
          usage: response.usageMetadata
            ? {
                prompt: response.usageMetadata.promptTokenCount,
                output: response.usageMetadata.candidatesTokenCount,
                total: response.usageMetadata.totalTokenCount,
              }
            : undefined,
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

export const __testing = { readParts, toContents };
