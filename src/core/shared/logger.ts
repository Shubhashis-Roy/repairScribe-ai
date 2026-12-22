import fs from "node:fs";
import path from "node:path";

export interface LogEntry {
  ts: string;
  runId: string;
  event: string;
  [key: string]: unknown;
}

export interface RunLogger {
  runId: string;
  file: string;
  log: (event: string, fields?: Record<string, unknown>) => void;
  read: () => LogEntry[];
}

function newRunId(): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `${stamp}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createRunLogger(logsDir: string, runId = newRunId()): RunLogger {
  const file = path.join(logsDir, `${runId}.jsonl`);
  let ready = false;

  function ensureFile(): void {
    if (ready) return;
    fs.mkdirSync(logsDir, { recursive: true });
    ready = true;
  }

  return {
    runId,
    file,
    log(event, fields = {}) {
      ensureFile();
      const entry: LogEntry = { ts: new Date().toISOString(), runId, event, ...fields };
      fs.appendFileSync(file, `${JSON.stringify(entry)}\n`, "utf8");
    },
    read() {
      if (!fs.existsSync(file)) return [];
      return fs
        .readFileSync(file, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line) as LogEntry);
    },
  };
}

export function createNullLogger(): RunLogger {
  const entries: LogEntry[] = [];
  return {
    runId: "null",
    file: "",
    log(event, fields = {}) {
      entries.push({ ts: new Date().toISOString(), runId: "null", event, ...fields });
    },
    read: () => entries,
  };
}
