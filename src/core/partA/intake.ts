import { audioMimeType, imageMimeType, type LlmClient } from "../shared/llm.ts";
import type { LlmFile } from "../shared/provider.ts";
import type { CaseAttachment } from "./caseState.ts";
import {
  TRANSCRIBE_PROMPT,
  TRANSCRIBE_SCHEMA,
  VISION_PROMPT,
  VISION_SCHEMA,
  type TranscribeOutput,
  type VisionOutput,
} from "./prompts/index.ts";

export type InboundMessage =
  | { type: "text"; text: string }
  | { type: "voice"; fileName: string; bytes: Uint8Array; caption?: string }
  | { type: "image"; fileName: string; bytes: Uint8Array; caption?: string };

export type IntakeProblem =
  | "unclear_voice"
  | "unreadable_image"
  | "photo_not_equipment"
  | "unsupported_file"
  | "empty_text";

export const MAX_TEXT_CHARS = 2_000;
export const MAX_VOICE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export interface IntakeResult {
  modelText: string | null;
  originalText: string;
  customerText: string;
  language: string | null;
  attachment: CaseAttachment | null;
  problem: IntakeProblem | null;
  truncatedFrom: number | null;
}

function listOrNone(items: string[]): string {
  return items.length > 0 ? items.join(", ") : "none";
}

function tooLarge(
  message: Extract<InboundMessage, { type: "voice" | "image" }>,
  limit: number,
): IntakeResult {
  return {
    modelText: null,
    originalText: "",
    customerText: "",
    language: null,
    attachment: {
      type: message.type,
      file: message.fileName,
      description_en: "File was too large to process.",
      transcript_original: null,
      transcript_en: null,
      problem: `file too large (${message.bytes.byteLength} bytes, limit ${limit})`,
    },
    problem: "unsupported_file",
    truncatedFrom: null,
  };
}

async function readVoice(
  message: Extract<InboundMessage, { type: "voice" }>,
  llm: LlmClient,
): Promise<IntakeResult> {
  if (message.bytes.byteLength > MAX_VOICE_BYTES) return tooLarge(message, MAX_VOICE_BYTES);

  let mimeType: string;
  try {
    mimeType = audioMimeType(message.fileName);
  } catch {
    return {
      modelText: null,
      originalText: "",
      customerText: "",
      language: null,
      attachment: {
        type: "voice",
        file: message.fileName,
        description_en: "Voice note in a file type we cannot open.",
        transcript_original: null,
        transcript_en: null,
        problem: "unsupported file type",
      },
      problem: "unsupported_file",
      truncatedFrom: null,
    };
  }

  const file: LlmFile = { bytes: message.bytes, mimeType, name: message.fileName };
  const heard = await llm.generateStructured<TranscribeOutput>({
    step: "transcribe",
    prompt: TRANSCRIBE_PROMPT,
    files: [file],
    schema: TRANSCRIBE_SCHEMA,
  });

  if (!heard.is_clear || !heard.transcript_original) {
    return {
      modelText: null,
      originalText: "",
      customerText: "",
      language: null,
      attachment: {
        type: "voice",
        file: message.fileName,
        description_en: "Voice note could not be understood.",
        transcript_original: null,
        transcript_en: null,
        problem: heard.unclear_reason ?? "unclear audio",
      },
      problem: "unclear_voice",
      truncatedFrom: null,
    };
  }

  const english = heard.transcript_en ?? "";
  return {
    modelText: `[voice note, language ${heard.language}] ${heard.transcript_original}\n(English: ${english})`,
    originalText: `[voice note] ${heard.transcript_original}`,
    customerText: heard.transcript_original,
    language: heard.language,
    attachment: {
      type: "voice",
      file: message.fileName,
      description_en: english || heard.transcript_original,
      transcript_original: heard.transcript_original,
      transcript_en: heard.transcript_en,
      problem: null,
    },
    problem: null,
    truncatedFrom: null,
  };
}

async function readImage(
  message: Extract<InboundMessage, { type: "image" }>,
  llm: LlmClient,
): Promise<IntakeResult> {
  if (message.bytes.byteLength > MAX_IMAGE_BYTES) return tooLarge(message, MAX_IMAGE_BYTES);

  let mimeType: string;
  try {
    mimeType = imageMimeType(message.fileName);
  } catch {
    return {
      modelText: null,
      originalText: "",
      customerText: "",
      language: null,
      attachment: {
        type: "image",
        file: message.fileName,
        description_en: "Photo in a file type we cannot open.",
        transcript_original: null,
        transcript_en: null,
        problem: "unsupported file type",
      },
      problem: "unsupported_file",
      truncatedFrom: null,
    };
  }

  const file: LlmFile = { bytes: message.bytes, mimeType, name: message.fileName };
  const seen = await llm.analyzeImage<VisionOutput>(file, VISION_SCHEMA, VISION_PROMPT);

  if (!seen.readable) {
    return {
      modelText: null,
      originalText: "",
      customerText: "",
      language: null,
      attachment: {
        type: "image",
        file: message.fileName,
        description_en: seen.description_en || "Photo could not be read.",
        transcript_original: null,
        transcript_en: null,
        problem: seen.unreadable_reason ?? "unreadable",
      },
      problem: "unreadable_image",
      truncatedFrom: null,
    };
  }

  if (seen.image_kind === "other") {
    return {
      modelText: null,
      originalText: "",
      customerText: "",
      language: null,
      attachment: {
        type: "image",
        file: message.fileName,
        description_en: seen.description_en,
        transcript_original: null,
        transcript_en: null,
        problem: "photo does not show the equipment",
      },
      problem: "photo_not_equipment",
      truncatedFrom: null,
    };
  }

  const summary = [
    `kind=${seen.image_kind}`,
    `serial=${seen.serial_number ?? "not readable"}`,
    `brand=${seen.brand ?? "not readable"}`,
    `model=${seen.model ?? "not readable"}`,
    `equipment=${seen.equipment_type ?? "not readable"}`,
    `error_codes=${listOrNone(seen.error_codes)}`,
    `status=${seen.status_text ?? "none"}`,
    `readings=${listOrNone(seen.readings)}`,
  ].join(", ");

  return {
    modelText:
      `[photo read by system: ${summary}]\n${seen.description_en}\n` +
      `Any serial above is only what the photo appears to show. Check it with find_machine before relying on it.`,
    originalText: "",
    customerText: "",
    language: null,
    attachment: {
      type: "image",
      file: message.fileName,
      description_en: seen.description_en,
      serialRead: seen.serial_number,
      transcript_original: null,
      transcript_en: null,
      problem: null,
    },
    problem: null,
    truncatedFrom: null,
  };
}

export function intakeText(message: Extract<InboundMessage, { type: "text" }>): IntakeResult {
  const text = message.text.trim();

  if (!text) {
    return {
      modelText: null,
      originalText: "",
      customerText: "",
      language: null,
      attachment: null,
      problem: "empty_text",
      truncatedFrom: null,
    };
  }

  const tooLong = text.length > MAX_TEXT_CHARS;
  return {
    modelText: tooLong ? `${text.slice(0, MAX_TEXT_CHARS)}\n[message truncated]` : text,
    originalText: text,
    customerText: text,
    language: null,
    attachment: null,
    problem: null,
    truncatedFrom: tooLong ? text.length : null,
  };
}

function withCaption(result: IntakeResult, raw: string | undefined): IntakeResult {
  const caption = (raw ?? "").trim();
  if (!caption) return result;

  const tooLong = caption.length > MAX_TEXT_CHARS;
  const forModel = tooLong ? `${caption.slice(0, MAX_TEXT_CHARS)}\n[message truncated]` : caption;

  const aboutTheFile =
    result.modelText ??
    `[the attached file could not be used: ${result.attachment?.problem ?? "unknown"}. ` +
      `Say so in your reply, then answer the message above.]`;

  return {
    ...result,
    modelText: `${forModel}\n${aboutTheFile}`,
    originalText: result.originalText ? `${caption}\n${result.originalText}` : caption,
    customerText: result.customerText ? `${caption}\n${result.customerText}` : caption,
    problem: null,
    truncatedFrom: tooLong ? caption.length : result.truncatedFrom,
  };
}

export async function intake(message: InboundMessage, llm: LlmClient): Promise<IntakeResult> {
  switch (message.type) {
    case "text":
      return intakeText(message);
    case "voice":
      return withCaption(await readVoice(message, llm), message.caption);
    case "image":
      return withCaption(await readImage(message, llm), message.caption);
  }
}
