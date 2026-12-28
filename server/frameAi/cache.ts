import { StructuredDiagnosticReport } from '../../src/types/instagramAudit';

interface CacheEntry {
  report: StructuredDiagnosticReport;
  expiresAt: number;
  createdAt: number;
}

const MAX_CACHE_ENTRIES = 120;
const FULL_DATA_TTL_MS = 10 * 60 * 1000; // 10 minutes for verified / partial audits
const SPARSE_DATA_TTL_MS = 2 * 60 * 1000; // 2 minutes for sparse/unavailable audits

const auditCache = new Map<string, CacheEntry>();

export function getCachedAudit(cleanUsername: string): StructuredDiagnosticReport | null {
  const key = cleanUsername.toLowerCase();
  const entry = auditCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    auditCache.delete(key);
    return null;
  }
  return entry.report;
}

export function setCachedAudit(
  cleanUsername: string,
  report: StructuredDiagnosticReport
): void {
  const key = cleanUsername.toLowerCase();
  const now = Date.now();
  const coverage = report.evidenceConfidence?.coveragePercent ?? 0;
  const ttl = coverage >= 40 ? FULL_DATA_TTL_MS : SPARSE_DATA_TTL_MS;

  if (auditCache.size >= MAX_CACHE_ENTRIES) {
    // Evict oldest entry
    let oldestKey: string | null = null;
    let oldestTs = Infinity;
    for (const [k, v] of auditCache.entries()) {
      if (v.createdAt < oldestTs) {
        oldestTs = v.createdAt;
        oldestKey = k;
      }
    }
    if (oldestKey) auditCache.delete(oldestKey);
  }

  auditCache.set(key, {
    report,
    createdAt: now,
    expiresAt: now + ttl,
  });
}

// Lightweight per-client sliding-window rate limiter to protect upstream providers
const RATE_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 20;
const clientHits = new Map<string, number[]>();

export function checkAuditRateLimit(clientKey: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const existing = (clientHits.get(clientKey) || []).filter((ts) => ts > cutoff);

  if (existing.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = existing[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + RATE_WINDOW_MS - now) / 1000));
    clientHits.set(clientKey, existing);
    return { allowed: false, retryAfterSeconds };
  }

  existing.push(now);
  clientHits.set(clientKey, existing);

  // Periodic cleanup
  if (clientHits.size > 500) {
    for (const [k, list] of clientHits.entries()) {
      const pruned = list.filter((ts) => ts > cutoff);
      if (pruned.length === 0) clientHits.delete(k);
      else clientHits.set(k, pruned);
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}
