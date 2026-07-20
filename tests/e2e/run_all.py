"""Run every E2E script; exit non-zero if any fail."""
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).parent
SCRIPTS = ["hydration.py", "checkout.py"]

failed = []
for s in SCRIPTS:
    print(f"\n=== {s} ===")
    r = subprocess.run([sys.executable, str(HERE / s)])
    if r.returncode != 0:
        failed.append(s)

if failed:
    print(f"\nFAILED: {', '.join(failed)}")
    sys.exit(1)
print("\nAll E2E suites passed.")