import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { evaluateLoginGuard, loadLoginPolicy, LOGIN_POLICY } from "../login-guard.server";
import { alertKindFor, maybeAlertSuspiciousLogin } from "../login-alerts.server";

type Attempt = { success: boolean; created_at: string };

/** Minimal chainable stub of the Supabase admin client. */
function makeAdmin(attempts: Attempt[], opts: { error?: boolean } = {}) {
  const inserted: Record<string, unknown[]> = {};
  const notifications: unknown[] = [];
  let existingNotification = false;
  const api = {
    inserted,
    notifications,
    setExistingNotification(v: boolean) {
      existingNotification = v;
    },
    from(table: string) {
      const builder: Record<string, unknown> = {};
      const chain = () => builder;
      const rows =
        table === "auth_login_attempts"
          ? attempts
          : table === "admin_notifications"
            ? existingNotification
              ? [{ id: "n1" }]
              : []
            : [];
      Object.assign(builder, {
        select: chain,
        eq: chain,
        gte: chain,
        or: chain,
        not: chain,
        order: chain,
        limit: () => Promise.resolve({ data: rows, error: opts.error ? new Error("x") : null }),
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
        insert: (row: unknown) => {
          (inserted[table] ??= []).push(row);
          if (table === "admin_notifications") notifications.push(row);
          return Promise.resolve({ error: null });
        },
        then: (r: (v: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(r),
      });
      return builder;
    },
  };
  return api;
}

const ago = (mins: number) => new Date(Date.now() - mins * 60_000).toISOString();
const fails = (n: number, mins = 1) =>
  Array.from({ length: n }, (_, i) => ({ success: false, created_at: ago(mins + i * 0.01) }));

describe("login guard rate limiting", () => {
  it("allows a clean caller with full remaining attempts", async () => {
    const s = await evaluateLoginGuard(makeAdmin([]) as never, "a@b.com", "1.1.1.1");
    expect(s.allowed).toBe(true);
    expect(s.remaining).toBe(LOGIN_POLICY.maxAttempts);
    expect(s.requiresChallenge).toBe(false);
  });

  it("requires a challenge after challengeAfter failures", async () => {
    const s = await evaluateLoginGuard(makeAdmin(fails(3)) as never, "a@b.com", "1.1.1.1");
    expect(s.allowed).toBe(true);
    expect(s.requiresChallenge).toBe(true);
  });

  it("blocks with retryAfter once maxAttempts is reached in the window", async () => {
    const s = await evaluateLoginGuard(makeAdmin(fails(5)) as never, "a@b.com", "1.1.1.1");
    expect(s.allowed).toBe(false);
    expect(s.reason).toBe("rate_limited");
    expect(s.retryAfter).toBeGreaterThan(0);
    expect(s.remaining).toBe(0);
  });

  it("hard-locks after lockThreshold failures", async () => {
    const s = await evaluateLoginGuard(makeAdmin(fails(10)) as never, "a@b.com", "1.1.1.1");
    expect(s.reason).toBe("locked");
    expect(s.retryAfter).toBeGreaterThan(0);
  });

  it("ignores failures that happened before the last success", async () => {
    const attempts = [{ success: true, created_at: ago(2) }, ...fails(6, 10)];
    const s = await evaluateLoginGuard(makeAdmin(attempts) as never, "a@b.com", "1.1.1.1");
    expect(s.allowed).toBe(true);
    expect(s.requiresChallenge).toBe(false);
  });

  it("fails open when the audit table is unreachable", async () => {
    const s = await evaluateLoginGuard(
      makeAdmin(fails(20), { error: true }) as never,
      "a@b.com",
      "1.1.1.1",
    );
    expect(s.allowed).toBe(true);
  });
});

describe("configurable thresholds", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.LOGIN_MAX_ATTEMPTS = "2";
    process.env.LOGIN_CHALLENGE_AFTER = "1";
    process.env.LOGIN_LOCK_THRESHOLD = "3";
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it("reads overrides from the environment", () => {
    const p = loadLoginPolicy();
    expect(p.maxAttempts).toBe(2);
    expect(p.challengeAfter).toBe(1);
    expect(p.lockThreshold).toBe(3);
    expect(p.windowMinutes).toBe(LOGIN_POLICY.windowMinutes);
  });

  it("ignores invalid values and falls back to defaults", () => {
    process.env.LOGIN_MAX_ATTEMPTS = "not-a-number";
    process.env.LOGIN_LOCK_MINUTES = "0";
    const p = loadLoginPolicy();
    expect(p.maxAttempts).toBe(LOGIN_POLICY.maxAttempts);
    expect(p.lockMinutes).toBe(LOGIN_POLICY.lockMinutes);
  });

  it("applies the tightened thresholds when evaluating", async () => {
    const s = await evaluateLoginGuard(makeAdmin(fails(2)) as never, "a@b.com", "1.1.1.1");
    expect(s.allowed).toBe(false);
    expect(s.reason).toBe("rate_limited");
  });
});

describe("audit logging + admin alerts", () => {
  it("maps guard statuses to alert kinds", () => {
    expect(
      alertKindFor({
        allowed: false,
        retryAfter: 5,
        remaining: 0,
        requiresChallenge: true,
        reason: "locked",
      }),
    ).toBe("locked");
    expect(
      alertKindFor({
        allowed: false,
        retryAfter: 5,
        remaining: 0,
        requiresChallenge: true,
        reason: "rate_limited",
      }),
    ).toBe("rate_limited");
    expect(
      alertKindFor({ allowed: true, retryAfter: 0, remaining: 1, requiresChallenge: true }),
    ).toBe("challenge");
    expect(
      alertKindFor({ allowed: true, retryAfter: 0, remaining: 4, requiresChallenge: false }),
    ).toBeNull();
  });

  it("writes an admin notification on escalation", async () => {
    const admin = makeAdmin([]);
    const sent = await maybeAlertSuspiciousLogin(admin as never, {
      identifier: "someone@example.com",
      ip: "9.9.9.9",
      userAgent: "vitest",
      status: {
        allowed: false,
        retryAfter: 900,
        remaining: 0,
        requiresChallenge: true,
        reason: "locked",
        failures: 10,
      },
    });
    expect(sent).toBe(true);
    expect(admin.notifications).toHaveLength(1);
    const row = admin.notifications[0] as { kind: string; title: string };
    expect(row.kind).toBe("security_login");
    expect(row.title).toContain("@example.com");
    expect(row.title).not.toContain("someone@");
  });

  it("does not alert twice inside the throttle window", async () => {
    const admin = makeAdmin([]);
    admin.setExistingNotification(true);
    const sent = await maybeAlertSuspiciousLogin(admin as never, {
      identifier: "someone@example.com",
      ip: "9.9.9.9",
      status: { allowed: true, retryAfter: 0, remaining: 1, requiresChallenge: true, failures: 3 },
    });
    expect(sent).toBe(false);
    expect(admin.notifications).toHaveLength(0);
  });

  it("does not alert for normal, non-escalated failures", async () => {
    const admin = makeAdmin([]);
    const sent = await maybeAlertSuspiciousLogin(admin as never, {
      identifier: "someone@example.com",
      ip: "9.9.9.9",
      status: { allowed: true, retryAfter: 0, remaining: 4, requiresChallenge: false, failures: 1 },
    });
    expect(sent).toBe(false);
  });
});
