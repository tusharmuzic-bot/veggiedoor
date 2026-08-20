# Plan - Standardize Site-Wide Footer

The user wants the homepage footer to match the "main footer" (which currently refers to the `Footer2` / `Footer2Demo` implementation) while retaining its current functionality and code logic (newsletter subscription, social links, etc.). 

Currently, the homepage (`src/routes/index.tsx`) uses `Footer2Demo`, but other pages (like `/contact` via `PageShell`) use the older `Footer` component. The request implies they want the `Footer2` style everywhere, including the homepage, but specifically noted "the home screen footer should be same as the main footer... But the home menu footer functionality and the code should be same as right now". This suggests they want to ensure `Footer2Demo` (the modern one) is used consistently and correctly configured.

## Proposed Changes

### 1. Update `PageShell` to use `Footer2Demo`
- Replace the legacy `Footer` import with `Footer2Demo` in `src/components/veggie/PageShell.tsx`.
- This ensures the "main footer" used by contact and other pages matches the new aesthetic.

### 2. Verify and refine `src/routes/index.tsx`
- The homepage already uses `<Footer2Demo />`. I will ensure it's positioned correctly at the bottom of the `main` tag or outside it to match `PageShell`.
- Currently it's outside `<main>`, which is correct for a sticky/bottom footer.

### 3. Synchronize `Footer2Demo` links and info
- Ensure `Footer2Demo` in `src/components/ui/footer-v2/demo.tsx` includes all support links (Support email, phone, address) found in the old `Footer.tsx` if they aren't already there.
- The user mentioned "all information" and "all icons". `Footer2` currently has `linkGroups` for Shop and Company, but we should add a "Support" or "Contact" group to match the old footer's completeness.

## Technical Details
- **Component Swap**: Replace `Footer` with `Footer2Demo` in `PageShell`.
- **Data Enrichment**: Update `Footer2Demo` to include Support links (email, phone, address) dynamically from `useSiteSettings`.
- **Consistency**: The "main footer" will now refer to the `Footer2` design across the whole storefront.

## Verification Plan
- **Visual Check**: Open the home page and contact page to verify both use the same high-fidelity footer.
- **Link Check**: Verify all social icons and support links are present and functional.
- **SSR Check**: Ensure no hydration mismatches or server-side errors.