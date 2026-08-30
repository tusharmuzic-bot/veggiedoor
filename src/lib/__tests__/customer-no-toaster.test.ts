import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(process.cwd(), "src");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) return walk(full);
    return /\.(ts|tsx)$/.test(full) ? [full] : [];
  });
}

function isAdminOrTest(file: string): boolean {
  const rel = path.relative(SRC, file).replace(/\\/g, "/");
  return (
    rel.startsWith("components/admin/") ||
    rel.startsWith("routes/admin") ||
    // admin-only primitives: shipped but never mounted on customer surfaces
    rel === "components/ui/sonner.tsx" ||
    rel === "lib/admin-notifications.ts" ||
    rel.includes("__tests__/") ||
    /\.test\.tsx?$/.test(rel)
  );
}

describe("customer-facing toast provider", () => {
  const files = walk(SRC).filter((f) => !isAdminOrTest(f));

  it("never mounts a Sonner toaster outside the admin shell", () => {
    const offenders = files.filter((f) => {
      const code = readFileSync(f, "utf8");
      return /<\s*(Toaster|Sonner)\b/.test(code);
    });
    expect(offenders.map((f) => path.relative(SRC, f))).toEqual([]);
  });

  it("never imports the sonner toast API in customer code", () => {
    const offenders = files.filter((f) => {
      const code = readFileSync(f, "utf8");
      return /from\s+["']sonner["']/.test(code) || /@\/components\/ui\/sonner/.test(code);
    });
    expect(offenders.map((f) => path.relative(SRC, f))).toEqual([]);
  });

  it("keeps inline failure messages on authenticated customer surfaces", () => {
    const inlineSurfaces = [
      "routes/cart.tsx",
      "routes/_authenticated/account.security.tsx",
      "routes/_authenticated/account.payment-methods.tsx",
      "components/veggie/ProfileIdentityForm.tsx",
    ];
    for (const rel of inlineSurfaces) {
      const code = readFileSync(path.join(SRC, rel), "utf8");
      expect(code, `${rel} should render an inline error region`).toMatch(
        /role="alert"|aria-live=/,
      );
    }
  });
});
