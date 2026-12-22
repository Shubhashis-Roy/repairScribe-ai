import { approveVisit, DispatcherError } from "@/src/core/partA/dispatcher.ts";
import { badRequest, failed, ok } from "../../_lib/http.ts";

export async function POST(request: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return badRequest("Expected a JSON body");
  }

  const LABELS: Record<string, string> = {
    ticketId: "a ticket",
    date: "a date",
    windowFrom: "a start time",
    windowTo: "an end time",
    dispatcherName: "your name",
  };

  const missing: string[] = [];
  const text = (field: string): string => {
    const value = body[field];
    if (typeof value !== "string" || !value.trim()) {
      missing.push(LABELS[field] ?? field);
      return "";
    }
    return value.trim();
  };

  const ticketId = text("ticketId");
  const input = {
    date: text("date"),
    windowFrom: text("windowFrom"),
    windowTo: text("windowTo"),
    dispatcherName: text("dispatcherName"),
    calledBackToVerify: body.calledBackToVerify === true,
  };

  if (missing.length > 0) {
    const list =
      missing.length === 1
        ? missing[0]
        : `${missing.slice(0, -1).join(", ")} and ${missing.at(-1) ?? ""}`;
    return badRequest(`Before confirming a visit, please fill in ${list}.`);
  }

  try {
    const result = await approveVisit(ticketId, input);
    return ok({
      envelope: result.envelope,
      sent: result.message,
      english: result.english,
      language: result.language,
      usedEnglishFallback: result.usedEnglishFallback,
    });
  } catch (error) {
    if (error instanceof DispatcherError) return badRequest(error.message);
    return failed(error, "Could not confirm the visit");
  }
}
