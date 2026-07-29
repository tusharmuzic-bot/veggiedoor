#!/usr/bin/env node
/**
 * Runs the QA matrix for a single account route and generates its report.
 *   npm run qa:one -- /account/profile
 */
import { spawnSync } from "node:child_process";

const route = process.argv[2];
if (!route) {
  console.error("Usage: npm run qa:one -- /account/profile");
  process.exit(1);
}

const env = { ...process.env, QA_ROUTES: route };
const run = (cmd, args) =>
  spawnSync(cmd, args, { stdio: "inherit", env, shell: process.platform === "win32" });

const matrix = run("npx", ["playwright", "test", "tests/e2e/account_matrix.spec.ts"]);
run("node", ["scripts/qa-report.mjs"]);
process.exit(matrix.status ?? 0);
