export function ok<T>(data: T): Response {
  return Response.json(data as Record<string, unknown>);
}

export function badRequest(message: string): Response {
  return Response.json({ error: message }, { status: 400 });
}

export function notFound(message: string): Response {
  return Response.json({ error: message }, { status: 404 });
}

export function failed(error: unknown, fallback: string): Response {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[api] ${fallback}:`, error);
  return Response.json({ error: message || fallback }, { status: 500 });
}

export function failedPrivately(error: unknown, customerMessage: string): Response {
  console.error("[api] chat failure:", error);
  return Response.json(
    {
      error: customerMessage,
      detail: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
    },
    { status: 500 },
  );
}

export function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`"${field}" is required`);
  }
  return value.trim();
}
