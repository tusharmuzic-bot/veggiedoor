#!/usr/bin/env python3
"""Aggregate SQL policy tests + webhook auth output into a concise
pass/fail summary. Consumed by the GitHub Actions PR check.

Reads (all optional, missing = skipped section):
  --policy   path to `psql -f tests/security/security_policies.sql` output
  --coupon   path to `psql -f tests/security/coupon_tampering.sql` output
  --webhook  path to `python tests/e2e/webhook_auth.py` output
  --linter   path to Supabase linter JSON (optional)

Writes markdown to stdout (and to $GITHUB_STEP_SUMMARY if set).
Exits 1 if any section failed; 0 otherwise.
"""
from __future__ import annotations
import argparse, os, pathlib, re, sys

PASS = "\u2705"; FAIL = "\u274c"; SKIP = "\u26a0\ufe0f"

def read(p: str | None) -> str:
    if not p: return ""
    try: return pathlib.Path(p).read_text(errors="replace")
    except FileNotFoundError: return ""

def summarise_psql(name: str, text: str) -> tuple[str, bool, list[str]]:
    if not text.strip():
        return f"{SKIP} **{name}**: not run", False, []
    passes = re.findall(r"NOTICE:\s*([A-Z0-9 _]+)\s*(?:PASS|BLOCKED)[^\n]*", text)
    fails  = re.findall(r"(?:ERROR|FAIL[A-Z]*):[^\n]*", text)
    ok = bool(passes) and not fails
    icon = PASS if ok else FAIL
    line = f"{icon} **{name}**: {len(passes)} checks passed"
    if fails: line += f", {len(fails)} FAILED"
    return line, not ok, fails[:5]

def summarise_webhook(text: str) -> tuple[str, bool, list[str]]:
    if not text.strip():
        return f"{SKIP} **Webhook auth**: not run", False, []
    passes = re.findall(r"^PASS:.*$", text, re.M)
    fails  = re.findall(r"^\s*-\s*.*$", text, re.M) if "FAILURES:" in text else []
    ok = bool(passes) and not fails
    icon = PASS if ok else FAIL
    line = f"{icon} **Webhook auth**: {len(passes)} checks passed"
    if fails: line += f", {len(fails)} FAILED"
    return line, not ok, fails[:5]

def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--policy"); ap.add_argument("--coupon")
    ap.add_argument("--webhook"); ap.add_argument("--linter")
    args = ap.parse_args()

    sections = []
    any_fail = False
    for name, path, fn in [
        ("SQL policy tests", args.policy, summarise_psql),
        ("Coupon tampering tests", args.coupon, summarise_psql),
    ]:
        line, failed, detail = fn(name, read(path)) if fn is summarise_psql else fn(read(path))
        sections.append((line, detail))
        any_fail = any_fail or failed
    line, failed, detail = summarise_webhook(read(args.webhook))
    sections.append((line, detail))
    any_fail = any_fail or failed

    md = ["## \ud83d\udd12 Security check summary", ""]
    for line, _ in sections: md.append(line)
    md.append("")
    for line, detail in sections:
        if detail:
            md.append(f"<details><summary>{line}</summary>\n")
            md.append("```")
            md.extend(detail)
            md.append("```")
            md.append("</details>")
    md.append("")
    md.append(f"**Overall:** {'FAIL '+FAIL if any_fail else 'PASS '+PASS}")
    out = "\n".join(md) + "\n"

    print(out)
    step_summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if step_summary:
        pathlib.Path(step_summary).write_text(out)
    return 1 if any_fail else 0

if __name__ == "__main__":
    sys.exit(main())