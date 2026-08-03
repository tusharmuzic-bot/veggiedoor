#!/usr/bin/env node
// Static guard: fails the build if any admin route or admin component
// imports storefront chrome. Runs as part of `bun run lint:admin-isolation`
// and in CI. Complements the runtime Playwright check in
// tests/e2e/admin_isolation.spec.ts.
//
// The admin CMS lives at top-level `/admin` and MUST render its own shell
// only (`AdminLayout` in src/routes/admin.tsx). Importing customer-facing
// components would leak the storefront back into the admin app.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const FORBIDDEN = [
  "@/components/veggie/Header",
  "@/components/veggie/Footer",
  "@/components/veggie/MobileBottomNav",
  "@/components/veggie/AnnouncementBar",
  "@/components/veggie/ProfileMenu",
  "@/components/veggie/GooeySearch",
  "@/components/veggie/SearchModal",
  "@/components/veggie/PageShell",
  "@/components/veggie/AccountShell",
  "@/components/veggie/CartSheet",
  "@/components/veggie/PwaUpdatePrompt",
  "@/components/veggie/PreviewGate",
  "@/components/veggie/PrefsSyncStatus",
  "@/components/veggie/SiteSeoHandler",
];

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    const s = statSync(p);
    if (s.isDirectory()) yield* walk(p);
    else if (/\.(tsx?|jsx?)$/.test(entry)) yield p;
  }
}

const scanTargets = [
  ...[...walk(join(ROOT, "src/routes"))].filter(
    (p) => /\/admin(?:\.|\/)/.test(p) || /\/admin\.tsx$/.test(p),
  ),
  ...[...walk(join(ROOT, "src/components/admin"))],
];

const violations = [];
for (const file of scanTargets) {
  const src = readFileSync(file, "utf8");
  for (const spec of FORBIDDEN) {
    // Match: from "spec"  or  import("spec")  or  from 'spec'
    const re = new RegExp(
      `(?:from\\s+|import\\()\\s*["']${spec.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\$&")}["']`,
    );
    if (re.test(src)) {
      violations.push({ file: relative(ROOT, file), spec });
    }
  }
}

if (violations.length) {
  console.error("\n\u2717 Admin isolation lint failed: admin code imports storefront chrome.\n");
  for (const v of violations) console.error(`  ${v.file}  \u2192  ${v.spec}`);
  console.error(
    "\nAdmin routes and components must not import @/components/veggie/*. Move shared primitives to a chrome-agnostic module.\n",
  );
  process.exit(1);
}

console.log(`\u2713 Admin isolation lint passed (${scanTargets.length} files scanned).`);
