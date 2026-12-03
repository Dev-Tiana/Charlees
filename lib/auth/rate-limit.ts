import { NextRequest } from 'next/server';

interface BucketEntry {
  timestamps: number[];
}

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS_PER_IP = 10;
const MAX_ATTEMPTS_PER_EMAIL = 6;

const globalForRateLimit = globalThis as typeof globalThis & {
  __charleesLoginRateLimit?: Map<string, BucketEntry>;
};

function getStore(): Map<string, BucketEntry> {
  if (!globalForRateLimit.__charleesLoginRateLimit) {
    globalForRateLimit.__charleesLoginRateLimit = new Map();
  }
  return globalForRateLimit.__charleesLoginRateLimit;
}

function pruneTimestamps(timestamps: number[], now: number): number[] {
  const cutoff = now - WINDOW_MS;
  return timestamps.filter((ts) => ts > cutoff);
}

export function extractClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);
  return 'unknown';
}

export function checkInMemoryLoginRateLimit(params: {
  ip: string;
  email: string;
}): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const store = getStore();

  const ipKey = `ip:${params.ip}`;
  const emailKey = `email:${params.email.trim().toLowerCase()}`;

  const ipEntry = store.get(ipKey);
  const ipTimes = ipEntry ? pruneTimestamps(ipEntry.timestamps, now) : [];
  if (ipEntry) {
    if (ipTimes.length === 0) store.delete(ipKey);
    else store.set(ipKey, { timestamps: ipTimes });
  }

  const emailEntry = store.get(emailKey);
  const emailTimes = emailEntry ? pruneTimestamps(emailEntry.timestamps, now) : [];
  if (emailEntry) {
    if (emailTimes.length === 0) store.delete(emailKey);
    else store.set(emailKey, { timestamps: emailTimes });
  }

  if (ipTimes.length >= MAX_ATTEMPTS_PER_IP) {
    const oldest = ipTimes[0] ?? now;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000)),
    };
  }

  if (emailTimes.length >= MAX_ATTEMPTS_PER_EMAIL) {
    const oldest = emailTimes[0] ?? now;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000)),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordFailedLoginRateLimit(params: { ip: string; email: string }): void {
  const now = Date.now();
  const store = getStore();
  const ipKey = `ip:${params.ip}`;
  const emailKey = `email:${params.email.trim().toLowerCase()}`;

  for (const key of [ipKey, emailKey]) {
    const existing = store.get(key);
    const pruned = existing ? pruneTimestamps(existing.timestamps, now) : [];
    pruned.push(now);
    store.set(key, { timestamps: pruned });
  }
}

export function clearAccountLoginRateLimit(email: string): void {
  const store = getStore();
  store.delete(`email:${email.trim().toLowerCase()}`);
}

export const LOGIN_RATE_LIMIT_WINDOW_MS = WINDOW_MS;
export const LOGIN_RATE_LIMIT_MAX_EMAIL = MAX_ATTEMPTS_PER_EMAIL;
export const LOGIN_RATE_LIMIT_MAX_IP = MAX_ATTEMPTS_PER_IP;
