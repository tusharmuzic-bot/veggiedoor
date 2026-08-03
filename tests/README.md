# VeggieDoor security tests

Two suites, both run in CI (see `.github/workflows/security-checks.yml`)
and locally.

## SQL policy + coupon tampering (`tests/security/*.sql`)

Runs inside a `BEGIN … ROLLBACK` block so the DB is untouched.

```bash
psql -v ON_ERROR_STOP=1 -f tests/security/security_policies.sql
psql -v ON_ERROR_STOP=1 -f tests/security/coupon_tampering.sql
```

Needs the usual `PG*` env vars.

## Webhook auth E2E (`tests/e2e/webhook_auth.py`)

```bash
VD_BASE_URL=https://veggiedoor.lovable.app \
CRON_SECRET=... \
python tests/e2e/webhook_auth.py
```

## PR summary

`scripts/security-summary.py` reads the three logs above and prints a
markdown pass/fail digest. The CI workflow writes it to
`$GITHUB_STEP_SUMMARY` so it shows up in the PR check.

## Required GitHub Actions secrets

| Secret                                               | Purpose                                    |
| ---------------------------------------------------- | ------------------------------------------ |
| `PGHOST` `PGPORT` `PGUSER` `PGPASSWORD` `PGDATABASE` | Read-only DB creds for SQL tests           |
| `VD_BASE_URL`                                        | Base URL to hit for the webhook E2E        |
| `CRON_SECRET`                                        | Same value stored in Lovable Cloud secrets |

If any group is missing the corresponding job is skipped (warning), not
failed, so forks and dependabot PRs still land.
