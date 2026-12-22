import { loadView, partBDataRoot, ReviewError } from "@/src/core/partB/review.ts";
import { badRequest, failed, ok } from "../../_lib/http.ts";

export async function GET(request: Request): Promise<Response> {
  const asked = new URL(request.url).searchParams.get("night");
  try {
    const view = loadView(partBDataRoot(), asked?.trim() || undefined);
    return ok({ view });
  } catch (error) {
    if (error instanceof ReviewError) return badRequest(error.message);
    return failed(error, "Could not read the triage");
  }
}
