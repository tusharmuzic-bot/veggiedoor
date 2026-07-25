"""End-to-end auth test for /api/public/hooks/dispatch-webhooks.

Verifies the endpoint returns 401 for unauthenticated callers and 200 for
callers presenting the correct CRON_SECRET (via header, bearer, or ?token=).
"""
import os, sys, urllib.request, urllib.error, json

BASE = os.environ.get("VD_BASE_URL", "http://localhost:8080")
PATH = "/api/public/hooks/dispatch-webhooks"
SECRET = os.environ.get("CRON_SECRET")

def call(method="POST", headers=None, query=""):
    url = f"{BASE}{PATH}{query}"
    req = urllib.request.Request(url, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, resp.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()

fails = []

# 1. No auth -> 401
s, _ = call()
if s != 401:
    fails.append(f"no-auth: expected 401, got {s}")
else:
    print("PASS: no-auth returns 401")

# 2. Wrong secret -> 401
s, _ = call(headers={"x-cron-secret": "definitely-wrong"})
if s != 401:
    fails.append(f"wrong-secret: expected 401, got {s}")
else:
    print("PASS: wrong secret returns 401")

if not SECRET:
    print("SKIP: CRON_SECRET not exported to shell; cannot test success path.")
else:
    # 3. Correct header -> 200
    s, body = call(headers={"x-cron-secret": SECRET})
    if s != 200:
        fails.append(f"header-auth: expected 200, got {s} body={body[:200]}")
    else:
        print("PASS: header auth returns 200")

    # 4. Correct bearer -> 200
    s, _ = call(headers={"authorization": f"Bearer {SECRET}"})
    if s != 200:
        fails.append(f"bearer-auth: expected 200, got {s}")
    else:
        print("PASS: bearer auth returns 200")

    # 5. Correct token query -> 200 (via GET, pg_cron style)
    from urllib.parse import quote
    s, _ = call(method="GET", query=f"?token={quote(SECRET)}")
    if s != 200:
        fails.append(f"token-auth: expected 200, got {s}")
    else:
        print("PASS: ?token= auth returns 200")

if fails:
    print("\nFAILURES:")
    for f in fails: print(" -", f)
    sys.exit(1)
print("\nAll webhook auth checks passed.")
