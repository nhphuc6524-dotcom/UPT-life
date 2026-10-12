type SocketRateRecord = {
  count: number;
  resetAt: number;
};

type SocketRateResult =
  | {
      allowed: true;
      remaining: number;
    }
  | {
      allowed: false;
      remaining: 0;
      retryAfter: number;
    };

export function createSocketRateGuard(
  options: {
    windowMs: number;
    max: number;
  },
) {
  const store = new Map<string, SocketRateRecord>();

  return {
    consume(key: string | number): SocketRateResult {
      const normalizedKey = String(key);
      const now = Date.now();
      const current = store.get(normalizedKey);

      if (!current || current.resetAt <= now) {
        store.set(normalizedKey, {
          count: 1,
          resetAt: now + options.windowMs,
        });

        return {
          allowed: true,
          remaining: Math.max(options.max - 1, 0),
        };
      }

      if (current.count >= options.max) {
        return {
          allowed: false,
          remaining: 0,
          retryAfter: Math.max(
            1,
            Math.ceil((current.resetAt - now) / 1000),
          ),
        };
      }

      current.count += 1;
      store.set(normalizedKey, current);

      return {
        allowed: true,
        remaining: Math.max(options.max - current.count, 0),
      };
    },

    clear(key: string | number) {
      store.delete(String(key));
    },
  };
}

export const socketMessageRateGuard =
  createSocketRateGuard({
    windowMs: 60 * 1000,
    max: 60,
  });
