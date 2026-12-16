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

interface MemoryBucket {
  timestamps: number[];
  windowMs: number;
  expiresAt: number;
}

const memoryBuckets = new Map<string, MemoryBucket>();
const MAX_MEMORY_KEYS = 2000;

function pruneMemoryBuckets(nowMs: number): void {
  if (memoryBuckets.size < MAX_MEMORY_KEYS) {
    return;
  }

  // First evict buckets whose own window has expired (preserves longer-window namespaces)
  for (const [bucketKey, bucket] of memoryBuckets.entries()) {
    if (bucket.expiresAt <= nowMs) {
      memoryBuckets.delete(bucketKey);
    }
  }

  // Hard LRU cap: if still over capacity under a distributed flood, evict oldest entries
  while (memoryBuckets.size >= MAX_MEMORY_KEYS) {
    const oldestKey = memoryBuckets.keys().next().value;
    if (!oldestKey) break;
    memoryBuckets.delete(oldestKey);
  }
}

function checkInMemoryRateLimit(
  bucketKey: string,
  limit: number,
  windowMs: number,
  nowMs: number
): RateLimitResult {
  pruneMemoryBuckets(nowMs);
  const cutoff = nowMs - windowMs;
  const previous = memoryBuckets.get(bucketKey);
  const existing = (previous?.timestamps ?? []).filter((ts) => ts > cutoff);

  if (existing.length >= limit) {
    const oldest = existing[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - nowMs) / 1000)
    );
    memoryBuckets.delete(bucketKey);
    memoryBuckets.set(bucketKey, {
      timestamps: existing,
      windowMs,
      expiresAt: (existing[existing.length - 1] ?? nowMs) + windowMs,
    });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  existing.push(nowMs);
  // Refresh insertion order for LRU eviction
  memoryBuckets.delete(bucketKey);
  memoryBuckets.set(bucketKey, {
    timestamps: existing,
    windowMs,
    expiresAt: nowMs + windowMs,
  });

  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.length),
    retryAfterSeconds: 0,
  };
}

/**
 * Extracts a normalized client identifier, preferring edge-injected headers
 * (`x-vercel-forwarded-for`, `cf-connecting-ip`, `x-real-ip`) over client-supplied
 * `x-forwarded-for`.
 */
export function extractClientIp(headers: Headers): string {
  const vercelIp = headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercelIp && vercelIp.length <= 64) {
    return vercelIp;
  }

  const cfIp = headers.get("cf-connecting-ip")?.trim();
  if (cfIp && cfIp.length <= 64) {
    return cfIp;
  }

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp && realIp.length <= 64) {
    return realIp;
  }

  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first && first.length <= 64) {
      return first;
    }
  }

  return "unknown";
}

/**
 * Enforces a sliding/fixed window rate limit using Upstash Redis REST when
 * configured, falling back to a bounded in-memory sliding window per instance.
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
