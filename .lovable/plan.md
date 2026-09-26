# Reduce unnecessary credit usage

## Goal
Keep the full store working while ensuring normal browsing never triggers AI generation and reducing avoidable background database traffic.

## Changes
- Confirm every AI request remains user-initiated: product nutrition chat only after a shopper sends a question, and nutrition generation only from admin product actions.
- Stop ordinary storefront visits from opening the broad admin/CMS live-data subscription. Keep instant same-browser CMS updates through the existing tab broadcast, and refresh public data only when returning after a sensible stale period.
- Avoid repeat background refreshes and duplicate public configuration reads where existing cached data can be reused.
- Keep essential Cloud-backed features unchanged: products, delivery areas, accounts, saved addresses, basket, checkout, orders, payments, and admin tools.
- Preserve crash reporting while preventing routine visits from creating unnecessary telemetry writes.

## Verification
- Check the homepage and product page network activity for zero AI requests during ordinary browsing.
- Verify products, delivery location, search, basket, and checkout still receive live data.
- Run focused tests and the project type check, then confirm the latest preview build is healthy.

## Expected limitation
The live store cannot use zero Cloud allowance because products, accounts, addresses, orders, and payments are stored in Lovable Cloud. These changes target waste: AI should cost nothing unless an AI feature is deliberately used, and routine Cloud traffic should be substantially lower.
