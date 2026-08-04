// Server-only brute-force protection for the sign-in endpoint.
//
// Policy (see LOGIN_POLICY):
//  - max 5 failed attempts per 15 min window, per email AND per IP
//  - hard lockout for 15 min after 10 failed attempts in an hour
//  - challenge (human verification) required after 3 failed attempts
// Every attempt (success or failure) is logged with IP + timestamp.
import type { SupabaseClient } from "@supabase/supabase-js";

export const LOGIN_POLICY = {
  maxAttempts: 5,
  windowMinutes: 15,
  lockThreshold: 10,
  lockWindowMinutes: 60,
  lockMinutes: 15,
  challengeAfter: 3,
} as const;

export type LoginGuardStatus = {
  allowed: boolean;
  /** Seconds the caller must wait before retrying (0 when allowed). */
  retryAfter: number;
  /** Remaining attempts inside the current window. */
  remaining: number;
  /** True once the caller must solve a challenge to submit. */
  requiresChallenge: boolean;
  reason?: "rate_limited" | "locked";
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
): Promise<LoginGuardStatus> {
  const since = new Date(Date.now() - LOGIN_POLICY.lockWindowMinutes * 60_000).toISOString();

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
      remaining: LOGIN_POLICY.maxAttempts,
      requiresChallenge: false,
    };
  }

  const rows = data as unknown as AttemptRow[];
  const lastSuccessAt = rows.find((r) => r.success)?.created_at;
  const failures = rows.filter(
    (r) => !r.success && (!lastSuccessAt || r.created_at > lastSuccessAt),
  );

  const now = Date.now();
  const windowStart = now - LOGIN_POLICY.windowMinutes * 60_000;
  const recent = failures.filter((r) => new Date(r.created_at).getTime() >= windowStart);

  // Hard lock first: lockThreshold failures inside the lock window.
  if (failures.length >= LOGIN_POLICY.lockThreshold) {
    const newest = new Date(failures[0]!.created_at).getTime();
    const unlockAt = newest + LOGIN_POLICY.lockMinutes * 60_000;
    if (unlockAt > now) {
      return {
        allowed: false,
        retryAfter: Math.ceil((unlockAt - now) / 1000),
        remaining: 0,
        requiresChallenge: true,
        reason: "locked",
      };
    }
  }

  if (recent.length >= LOGIN_POLICY.maxAttempts) {
    const oldest = recent[recent.length - 1]!;
    const retryAt = new Date(oldest.created_at).getTime() + LOGIN_POLICY.windowMinutes * 60_000;
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((retryAt - now) / 1000)),
      remaining: 0,
      requiresChallenge: true,
      reason: "rate_limited",
    };
  }

  return {
    allowed: true,
    retryAfter: 0,
    remaining: Math.max(0, LOGIN_POLICY.maxAttempts - recent.length),
    requiresChallenge: recent.length >= LOGIN_POLICY.challengeAfter,
  };
}
