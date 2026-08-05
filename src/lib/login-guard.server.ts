// Server-only brute-force protection for the sign-in endpoint.
//
// Policy (see LOGIN_POLICY):
//  - max 5 failed attempts per 15 min window, per email AND per IP
//  - hard lockout for 15 min after 10 failed attempts in an hour
//  - challenge (human verification) required after 3 failed attempts
// Every attempt (success or failure) is logged with IP + timestamp.
import type { SupabaseClient } from "@supabase/supabase-js";
import { createHmac, timingSafeEqual } from "node:crypto";


export type LoginPolicy = {
  maxAttempts: number;
  windowMinutes: number;
  lockThreshold: number;
  lockWindowMinutes: number;
  lockMinutes: number;
  challengeAfter: number;
};

/** Built-in defaults, used when no env override is present. */
export const LOGIN_POLICY: LoginPolicy = {
  maxAttempts: 5,
  windowMinutes: 15,
  lockThreshold: 10,
  lockWindowMinutes: 60,
  lockMinutes: 15,
  challengeAfter: 3,
};

function envInt(name: string, fallback: number, min: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < min) return fallback;
  return n;
}

/**
 * Per-deployment thresholds. Read at call time (never at module scope) so the
 * serverless runtime's injected env is available.
 *
 *   LOGIN_MAX_ATTEMPTS        failures allowed inside the rolling window (5)
 *   LOGIN_WINDOW_MINUTES      rolling rate-limit window in minutes (15)
 *   LOGIN_LOCK_THRESHOLD      failures that trigger a hard lockout (10)
 *   LOGIN_LOCK_WINDOW_MINUTES lookback window for the lockout counter (60)
 *   LOGIN_LOCK_MINUTES        lockout duration in minutes (15)
 *   LOGIN_CHALLENGE_AFTER     failures before a challenge is required (3)
 */
export function loadLoginPolicy(): LoginPolicy {
  return {
    maxAttempts: envInt("LOGIN_MAX_ATTEMPTS", LOGIN_POLICY.maxAttempts, 1),
    windowMinutes: envInt("LOGIN_WINDOW_MINUTES", LOGIN_POLICY.windowMinutes, 1),
    lockThreshold: envInt("LOGIN_LOCK_THRESHOLD", LOGIN_POLICY.lockThreshold, 1),
    lockWindowMinutes: envInt("LOGIN_LOCK_WINDOW_MINUTES", LOGIN_POLICY.lockWindowMinutes, 1),
    lockMinutes: envInt("LOGIN_LOCK_MINUTES", LOGIN_POLICY.lockMinutes, 1),
    challengeAfter: envInt("LOGIN_CHALLENGE_AFTER", LOGIN_POLICY.challengeAfter, 1),
  };
}

export type LoginGuardStatus = {
  allowed: boolean;
  /** Seconds the caller must wait before retrying (0 when allowed). */
  retryAfter: number;
  /** Remaining attempts inside the current window. */
  remaining: number;
  /** True once the caller must solve a challenge to submit. */
  requiresChallenge: boolean;
  /** A server-signed challenge string, if requiresChallenge is true. */
  challenge?: { a: number; b: number; signature: string };
  reason?: "rate_limited" | "locked" | "challenge_failed";
  /** Failures counted since the last successful sign-in (for alerting). */
  failures?: number;
};


export function normalizeIdentifier(email: string): string {
  return email.trim().toLowerCase().slice(0, 320);
}

/** Best-effort client IP from proxy headers. */
export function clientIpFrom(headers: Headers): string {
  const candidates = [
    headers.get("cf-connecting-ip"),
    headers.get("x-real-ip"),
    headers.get("x-forwarded-for")?.split(",")[0],
  ];
  for (const c of candidates) {
    const v = c?.trim();
    if (v) return v.slice(0, 64);
  }
  return "unknown";
}

type AttemptRow = { success: boolean; created_at: string };

/**
 * Evaluate the guard for one email + IP pair without recording anything.
 * Counts only failures that happened after the last successful sign-in.
 */
export async function evaluateLoginGuard(
  admin: SupabaseClient<any, any, any>,
  identifier: string,
  ip: string,
  policy: LoginPolicy = loadLoginPolicy(),
): Promise<LoginGuardStatus> {
  const since = new Date(Date.now() - policy.lockWindowMinutes * 60_000).toISOString();

  const { data, error } = await admin
    .from("auth_login_attempts")
    .select("success, created_at")
    .gte("created_at", since)
    .or(`identifier.eq.${identifier},ip_address.eq.${ip}`)
    .order("created_at", { ascending: false })
    .limit(200);

  // Fail open on infrastructure errors — never lock everyone out of the site.
  if (error || !data) {
    return {
      allowed: true,
      retryAfter: 0,
      remaining: policy.maxAttempts,
      requiresChallenge: false,
      failures: 0,
    };
  }

  const rows = data as unknown as AttemptRow[];
  const lastSuccessAt = rows.find((r) => r.success)?.created_at;
  const failures = rows.filter(
    (r) => !r.success && (!lastSuccessAt || r.created_at > lastSuccessAt),
  );

  const now = Date.now();
  const windowStart = now - policy.windowMinutes * 60_000;
  const recent = failures.filter((r) => new Date(r.created_at).getTime() >= windowStart);

  // Hard lock first: lockThreshold failures inside the lock window.
  if (failures.length >= policy.lockThreshold) {
    const newest = new Date(failures[0]!.created_at).getTime();
    const unlockAt = newest + policy.lockMinutes * 60_000;
    if (unlockAt > now) {
      return {
        allowed: false,
        retryAfter: Math.ceil((unlockAt - now) / 1000),
        remaining: 0,
        requiresChallenge: true,
        reason: "locked",
        failures: failures.length,
      };
    }
  }

  if (recent.length >= policy.maxAttempts) {
    const oldest = recent[recent.length - 1]!;
    const retryAt = new Date(oldest.created_at).getTime() + policy.windowMinutes * 60_000;
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((retryAt - now) / 1000)),
      remaining: 0,
      requiresChallenge: true,
      reason: "rate_limited",
      failures: recent.length,
    };
  }

  const requiresChallenge = recent.length >= policy.challengeAfter;
  let challenge;

  if (requiresChallenge) {
    const a = 2 + Math.floor(Math.random() * 8);
    const b = 2 + Math.floor(Math.random() * 8);
    const secret = process.env["LOGIN_CHALLENGE_SECRET"] || "dev-secret-keep-it-safe";
    const signature = createHmac("sha256", secret)
      .update(`${identifier}:${ip}:${a + b}`)
      .digest("hex");
    challenge = { a, b, signature };
  }

  return {
    allowed: true,
    retryAfter: 0,
    remaining: Math.max(0, policy.maxAttempts - recent.length),
    requiresChallenge,
    challenge,
    failures: recent.length,
  };
}

/**
 * Verify a server-signed challenge.
 */
export function verifyChallenge(
  identifier: string,
  ip: string,
  answer: number,
  signature: string,
): boolean {
  const secret = process.env["LOGIN_CHALLENGE_SECRET"] || "dev-secret-keep-it-safe";
  const expected = createHmac("sha256", secret).update(`${identifier}:${ip}:${answer}`).digest("hex");
  return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

/**
 * Record a security metric for monitoring.
 */
export async function publishSecurityMetric(
  admin: SupabaseClient<any, any, any>,
  name: string,
  metadata: any = {},
) {
  await admin.from("security_metrics").insert({
    metric_name: name,
    metadata,
  });
}

/**
 * Helper to set standard rate-limit headers.
 */
export function setRateLimitHeaders(
  setResponseHeader: (name: string, value: string) => void,
  status: LoginGuardStatus,
  policy: LoginPolicy,
) {
  setResponseHeader("X-RateLimit-Limit", policy.maxAttempts.toString());
  setResponseHeader("X-RateLimit-Remaining", status.remaining.toString());
  setResponseHeader("X-RateLimit-Reset", (Date.now() / 1000 + status.retryAfter).toString());
  if (!status.allowed) {
    setResponseHeader("Retry-After", status.retryAfter.toString());
  }
}

