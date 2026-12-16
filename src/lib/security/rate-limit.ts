export interface RateLimitOptions {
  namespace: string;
  key: string;
  limit: number;
  windowMs: number;
  upstashUrl?: string;
  upstashToken?: string;
  nowMs?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const memoryBuckets = new Map<string, number[]>();
const MAX_MEMORY_KEYS = 2000;

function pruneMemoryBuckets(nowMs: number, maxWindowMs: number): void {
  if (memoryBuckets.size < MAX_MEMORY_KEYS) {
    return;
  }
  const cutoff = nowMs - maxWindowMs;
  for (const [bucketKey, timestamps] of memoryBuckets.entries()) {
    const active = timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      memoryBuckets.delete(bucketKey);
    } else {
      memoryBuckets.set(bucketKey, active);
    }
  }
}

function checkInMemoryRateLimit(
  bucketKey: string,
  limit: number,
  windowMs: number,
  nowMs: number
): RateLimitResult {
  pruneMemoryBuckets(nowMs, windowMs);
  const cutoff = nowMs - windowMs;
  const existing = (memoryBuckets.get(bucketKey) ?? []).filter(
    (ts) => ts > cutoff
  );

  if (existing.length >= limit) {
    const oldest = existing[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000)
    );
    memoryBuckets.set(bucketKey, existing);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  existing.push(nowMs);
  memoryBuckets.set(bucketKey, existing);

  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.length),
    retryAfterSeconds: 0,
  };
}

/**
 * Extracts a normalized client identifier from standard reverse-proxy headers.
 */
export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first && first.length <= 64) {
      return first;
    }
  }

  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp && cfIp.length <= 64) {
    return cfIp;
  }

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp && realIp.length <= 64) {
    return realIp;
  }

  return "unknown";
}

/**
 * Enforces a fixed/sliding window rate limit using Upstash Redis REST when
 * configured, falling back to an in-memory sliding window per instance.
 */
export async function checkRateLimit(
  options: RateLimitOptions
): Promise<RateLimitResult> {
  const { namespace, key, limit, windowMs, upstashUrl, upstashToken } = options;
  const nowMs = options.nowMs ?? Date.now();
  const bucketKey = `rl:${namespace}:${key}`;

  if (upstashUrl && upstashToken) {
    try {
      const response = await fetch(`${upstashUrl.replace(/\/$/, "")}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", bucketKey],
          ["PEXPIRE", bucketKey, String(windowMs), "NX"],
          ["PTTL", bucketKey],
        ]),
        cache: "no-store",
      });

      if (response.ok) {
        const results = (await response.json()) as Array<{ result?: unknown }>;
        const count = Number(results[0]?.result ?? 0);
        const pttl = Number(results[2]?.result ?? windowMs);
        if (Number.isFinite(count) && count > 0) {
          if (count > limit) {
            return {
              allowed: false,
              remaining: 0,
              retryAfterSeconds: Math.max(
                1,
                Math.ceil((pttl > 0 ? pttl : windowMs) / 1000)
              ),
            };
          }
          return {
            allowed: true,
            remaining: Math.max(0, limit - count),
            retryAfterSeconds: 0,
          };
        }
      }
    } catch {
      // Fall back safely to in-memory window if Redis is momentarily unreachable.
    }
  }

  return checkInMemoryRateLimit(bucketKey, limit, windowMs, nowMs);
}

/**
 * Clears in-memory buckets (used in automated unit tests only).
 */
export function resetInMemoryRateLimits(): void {
  memoryBuckets.clear();
}
