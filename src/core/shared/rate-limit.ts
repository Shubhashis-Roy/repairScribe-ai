export interface RateLimiter {
  acquire: () => Promise<void>;
}

export interface RateLimiterOptions {
  maxPerMinute: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createRateLimiter({
  maxPerMinute,
  now = Date.now,
  sleep = defaultSleep,
}: RateLimiterOptions): RateLimiter {
  const windowMs = 60_000;
  const timestamps: number[] = [];
  let queue: Promise<void> = Promise.resolve();

  async function take(): Promise<void> {
    for (;;) {
      const cutoff = now() - windowMs;
      while (timestamps.length > 0 && timestamps[0]! <= cutoff) timestamps.shift();

      if (timestamps.length < maxPerMinute) {
        timestamps.push(now());
        return;
      }

      await sleep(Math.max(1, timestamps[0]! + windowMs - now()));
    }
  }

  return {
    acquire() {
      const next = queue.then(take);
      queue = next.catch(() => undefined);
      return next;
    },
  };
}
