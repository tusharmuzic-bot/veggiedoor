# Delivery location picker with coverage map

Goal: a Blinkit/Zomato-style "Deliver to" picker in the header on every public page (desktop and mobile). Anyone can search or pin an address, instantly see whether it's covered, and save several addresses.

## What shoppers get
- **Header "Deliver to" button** (desktop header + the mobile delivery bar): shows the current address and live ETA, or "Set delivery location".
- **Location sheet** (bottom sheet on phones, side panel on desktop):
  - Search box with address suggestions as you type.
  - "Use my current location" button.
  - A map with a draggable pin, plus shaded circles showing every area you deliver to.
  - Clear result under the pin: "We deliver here · 12–18 min" or "Not in our delivery area yet" with the nearest covered area.
  - Save form: label (Home / Work / Other), flat/house, landmark, name, phone.
  - "Saved addresses" list: pick, edit, delete, set default. Areas outside coverage are marked and can't be picked for delivery.
- **Guests** save addresses on their device. **Signed-in shoppers** save them to their account, so they show up in checkout and the account page. When a guest signs in, their device addresses are copied to the account.
- **Public "Where we deliver" page** (the existing delivery areas page) gets the same coverage map.

## What admins get
- Each delivery zone in Admin → Delivery zones gets a map centre and a radius (km), set by dropping a pin and dragging a slider. Existing PIN-code matching still works as a fallback.

## Rules
- Coverage = the point is inside any active zone's radius (nearest zone wins; its ETA and fee apply). If a zone has no centre yet, the PIN code match is used.
- Checkout only lets shoppers pick addresses that are covered. The server re-checks coverage when the order is placed, so it can't be bypassed.

## Technical details
- DB migration: add `latitude`, `longitude`, `radius_km` (nullable, default 3) to `delivery_zones`; add `label`, `latitude`, `longitude`, `landmark`, `zone_id` to `addresses` if missing. RLS stays owner-scoped.
- Shared `src/lib/coverage.ts`: haversine distance + `findCoveringZone(zones, lat, lng, pincode)`, used by the client, the checkout, and a server check in order placement.
- Address search/reverse-geocode via Google Places (New) + Geocoding through the connector gateway in signed/rate-bounded server functions (debounced 300 ms, session tokens). Map drawing uses the existing `src/lib/google-maps.ts` loader with circles and `clickableIcons: false`.
- `useDeliverySelection` extended to store lat/lng/zone and a list of guest addresses; sync to `addresses` table on sign-in.
- New `DeliveryLocationSheet` component used by `Header.tsx` and `MobileDeliveryBar.tsx`; the map is lazy-loaded so the home page stays fast.
- Tests: coverage math unit tests; Playwright at 390px and 1280px for search → pin → covered/not covered → save → reselect.

## Important limitation
The built-in Google Maps key only works on the lovable.app addresses. On **veggiedoor.com** the map needs your own Google Maps key. Until you add one, the site shows a PIN-code/area search with the coverage list instead of the map, so nothing breaks.
