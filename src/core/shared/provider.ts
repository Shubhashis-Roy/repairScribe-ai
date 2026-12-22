import type { LlmStep } from "./config.ts";

export interface LlmFile {
  bytes: Uint8Array;
  mimeType: string;
  name: string;
}

export interface JsonSchema {
  [key: string]: unknown;
}

export interface ToolDeclaration {
  name: string;
  description: string;
  parameters: JsonSchema;
}

export interface ToolCall {
  name: string;
  args: Record<string, unknown>;
  thoughtSignature?: string;
}

export interface ToolResult {
  name: string;
  result: unknown;
}

export type ChatTurn =
  | { role: "user"; text?: string; files?: LlmFile[] }
  | { role: "model"; text?: string; textThoughtSignature?: string; toolCalls?: ToolCall[] }
  | { role: "tool"; results: ToolResult[] };

export interface ProviderRequest {
  step: LlmStep;
  model: string;
  promptVersion?: string;
  system?: string;
  turns: ChatTurn[];
  responseSchema?: JsonSchema;
  tools?: ToolDeclaration[];
  timeoutMs: number;
}

export interface TokenUsage {
  prompt?: number;
  output?: number;
  total?: number;
}

export interface ProviderResult {
  text: string | null;
  toolCalls: ToolCall[];
  textThoughtSignature?: string;
  usage?: TokenUsage;
}

export interface LlmProvider {
  name: string;
  generate: (request: ProviderRequest) => Promise<ProviderResult>;
}
