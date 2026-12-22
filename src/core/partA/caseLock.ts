const chains = new Map<string, Promise<unknown>>();

export function withCaseLock<T>(caseId: string, work: () => Promise<T>): Promise<T> {
  const previous = chains.get(caseId) ?? Promise.resolve();
  const next = previous.then(work, work);
  chains.set(
    caseId,
    next.then(
      () => undefined,
      () => undefined,
    ),
  );
  return next;
}

export function resetCaseLocksForTests(): void {
  chains.clear();
}
