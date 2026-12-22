import fs from "node:fs";
import path from "node:path";
import { getConfig, type Config } from "../shared/config.ts";

const UPLOADS = "uploads";

function safeSegment(value: string): string {
  const cleaned = path.basename(value).replace(/[^A-Za-z0-9._-]/g, "_");
  if (!cleaned || cleaned.startsWith(".")) throw new Error(`Unusable file name: "${value}"`);
  return cleaned;
}

export function saveUpload(
  caseId: string,
  fileName: string,
  bytes: Uint8Array,
  config: Config = getConfig(),
): string {
  const folder = safeSegment(caseId);
  const stamp = Date.now().toString(36);
  const name = `${stamp}-${safeSegment(fileName)}`;

  const directory = path.join(config.paths.data, UPLOADS, folder);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, name), bytes);

  return path.posix.join(UPLOADS, folder, name);
}

export interface StoredFile {
  bytes: Buffer;
  name: string;
}

export function readStoredFile(relative: string, config: Config = getConfig()): StoredFile | null {
  const root = path.resolve(config.paths.data, UPLOADS);
  const full = path.resolve(root, relative.replace(/^uploads[/\\]/, ""));

  if (full !== root && !full.startsWith(root + path.sep)) return null;
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return null;

  return { bytes: fs.readFileSync(full), name: path.basename(full) };
}

export interface SampleFile {
  label: string;
  kind: "voice" | "image";
  file: string;
}

export function listSampleFiles(config: Config = getConfig()): SampleFile[] {
  const base = path.join(config.paths.sampleData, "partA");
  const folders: { folder: string; kind: "voice" | "image" }[] = [
    { folder: "audio", kind: "voice" },
    { folder: "images", kind: "image" },
  ];

  const found: SampleFile[] = [];
  for (const { folder, kind } of folders) {
    const directory = path.join(base, folder);
    if (!fs.existsSync(directory)) continue;

    for (const entry of fs.readdirSync(directory).sort()) {
      if (entry.startsWith(".")) continue;
      if (!fs.statSync(path.join(directory, entry)).isFile()) continue;
      found.push({ label: `${folder}/${entry}`, kind, file: path.posix.join(folder, entry) });
    }
  }
  return found;
}

export function readSampleFile(relative: string, config: Config = getConfig()): StoredFile | null {
  const root = path.resolve(config.paths.sampleData, "partA");
  const full = path.resolve(root, relative);

  if (!full.startsWith(root + path.sep)) return null;
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) return null;

  return { bytes: fs.readFileSync(full), name: path.basename(full) };
}
