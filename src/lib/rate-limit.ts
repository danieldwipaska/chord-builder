import "server-only";
import type { NextRequest } from "next/server";
import { getDb } from "./mongodb";

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number; // Unix timestamp in seconds
  retryAfterSeconds: number;
};

type MemoryBucket = {
  count: number;
  expiresAtMs: number;
};

const memoryBuckets = new Map<string, MemoryBucket>();
const MAX_MEMORY_BUCKETS = 5000;

function checkMemoryRateLimit(
  bucketKey: string,
  limit: number,
  windowEndMs: number
): RateLimitResult {
  const now = Date.now();

  if (memoryBuckets.size > MAX_MEMORY_BUCKETS) {
    for (const [key, entry] of memoryBuckets.entries()) {
      if (entry.expiresAtMs <= now) {
        memoryBuckets.delete(key);
      }
    }
  }

  const existing = memoryBuckets.get(bucketKey);
  if (!existing || existing.expiresAtMs <= now) {
    memoryBuckets.set(bucketKey, { count: 1, expiresAtMs: windowEndMs });
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - 1),
      resetAt: Math.ceil(windowEndMs / 1000),
      retryAfterSeconds: 0,
    };
  }

  existing.count += 1;
  const allowed = existing.count <= limit;
  const remaining = Math.max(0, limit - existing.count);
  const retryAfterSeconds = allowed
    ? 0
    : Math.max(1, Math.ceil((existing.expiresAtMs - now) / 1000));

  return {
    allowed,
    limit,
    remaining,
    resetAt: Math.ceil(existing.expiresAtMs / 1000),
    retryAfterSeconds,
  };
}

export async function checkRateLimit(options: {
  scope: string;
  identifier: string;
  limit: number;
  windowMs: number;
}): Promise<RateLimitResult> {
  const { scope, identifier, limit, windowMs } = options;
  const now = Date.now();
  const bucketIndex = Math.floor(now / windowMs);
  const windowEndMs = (bucketIndex + 1) * windowMs;
  const safeId = identifier.slice(0, 128);
  const bucketKey = `${scope}:${safeId}:${bucketIndex}`;

  // Pre-check fast in-memory limit to protect DB from flood bursts
  const memResult = checkMemoryRateLimit(bucketKey, limit, windowEndMs);
  if (!memResult.allowed) {
    return memResult;
  }

  try {
    const db = await getDb();
    const expiresAt = new Date(windowEndMs + 60_000);
    const doc = await db.collection("rate_limits").findOneAndUpdate(
      { key: bucketKey },
      {
        $inc: { count: 1 },
        $setOnInsert: { key: bucketKey, expiresAt },
      },
      { upsert: true, returnDocument: "after" }
    );

    const count = typeof doc?.count === "number" ? doc.count : 1;
    const allowed = count <= limit;
    const remaining = Math.max(0, limit - count);
    const retryAfterSeconds = allowed
      ? 0
      : Math.max(1, Math.ceil((windowEndMs - now) / 1000));

    return {
      allowed,
      limit,
      remaining,
      resetAt: Math.ceil(windowEndMs / 1000),
      retryAfterSeconds,
    };
  } catch {
    // Fallback cleanly to in-memory limiter if DB is unavailable
    return memResult;
  }
}

export function getClientIp(request: NextRequest | Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && /^[a-fA-F0-9.:]{3,45}$/.test(realIp)) {
    return realIp;
  }

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first && /^[a-fA-F0-9.:]{3,45}$/.test(first)) {
      return first;
    }
  }

  return "unknown";
}

export function buildRateLimitHeaders(result: RateLimitResult): HeadersInit {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(result.resetAt),
  };
  if (!result.allowed) {
    headers["Retry-After"] = String(result.retryAfterSeconds);
  }
  return headers;
}

