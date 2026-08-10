// Shared delivery coverage config. Sourced from the Jammu neighbourhoods we
// currently operate in — reused by the /delivery-areas page, the checkout
// coverage gate, and the address map picker overlay.

import { FARM_HUB } from "@/lib/google-maps";

export type Area = { name: string; slug: string; pincode: string; window: string };

export const AREAS: Area[] = [
  { name: "Gandhi Nagar", slug: "gandhi-nagar", pincode: "180004", window: "60–90 min" },
  { name: "Trikuta Nagar", slug: "trikuta-nagar", pincode: "180012", window: "60–90 min" },
  { name: "Channi Himmat", slug: "channi-himmat", pincode: "180015", window: "90–120 min" },
  { name: "Bahu Fort", slug: "bahu-fort", pincode: "180006", window: "90–120 min" },
  { name: "Talab Tillo", slug: "talab-tillo", pincode: "180002", window: "60–90 min" },
  { name: "Rehari Colony", slug: "rehari-colony", pincode: "180005", window: "60–90 min" },
  { name: "Janipur", slug: "janipur", pincode: "180007", window: "90–120 min" },
  { name: "Bakshi Nagar", slug: "bakshi-nagar", pincode: "180001", window: "60–90 min" },
  { name: "Sainik Colony", slug: "sainik-colony", pincode: "180011", window: "90–120 min" },
  { name: "Nanak Nagar", slug: "nanak-nagar", pincode: "180004", window: "60–90 min" },
  { name: "Digiana", slug: "digiana", pincode: "180010", window: "120 min" },
  { name: "Greater Kailash", slug: "greater-kailash", pincode: "180011", window: "90 min" },
  { name: "Roop Nagar", slug: "roop-nagar", pincode: "180013", window: "90 min" },
  { name: "Sarwal", slug: "sarwal", pincode: "180005", window: "60–90 min" },
  { name: "Shastri Nagar", slug: "shastri-nagar", pincode: "180004", window: "60–90 min" },
  { name: "Paloura", slug: "paloura", pincode: "181121", window: "120 min" },
  { name: "Miran Sahib", slug: "miran-sahib", pincode: "181101", window: "120–150 min" },
  { name: "R.S. Pura", slug: "rs-pura", pincode: "181102", window: "150 min" },
  { name: "Bishnah", slug: "bishnah", pincode: "181132", window: "150 min" },
  { name: "Akhnoor", slug: "akhnoor", pincode: "181201", window: "180 min" },
  { name: "Nagrota", slug: "nagrota", pincode: "181221", window: "120 min" },
  { name: "Samba", slug: "samba", pincode: "184121", window: "180 min" },
];

/** Delivery slots offered in every covered area. */
export const DELIVERY_SLOTS = [
  { label: "Morning", time: "7:00 – 11:00 AM", note: "Picked at dawn, best for daily greens" },
  { label: "Afternoon", time: "12:00 – 4:00 PM", note: "Most popular slot for households" },
  { label: "Evening", time: "4:00 – 8:00 PM", note: "After-work delivery to your door" },
  { label: "Night", time: "8:00 – 10:00 PM", note: "Late orders for next-morning cooking" },
];

export function findAreaBySlug(slug: string | undefined | null): Area | undefined {
  if (!slug) return undefined;
  return AREAS.find((a) => a.slug === slug.trim().toLowerCase());
}

/** Other covered areas closest in the list — used for internal linking. */
export function nearbyAreas(slug: string, count = 4): Area[] {
  const i = AREAS.findIndex((a) => a.slug === slug);
  if (i === -1) return AREAS.slice(0, count);
  const rest = AREAS.filter((_, idx) => idx !== i);
  return [...rest.slice(i), ...rest.slice(0, i)].slice(0, count);
}

const PINCODES = new Set(AREAS.map((a) => a.pincode));

export function isPincodeCovered(pincode: string | undefined | null): boolean {
  if (!pincode) return false;
  return PINCODES.has(pincode.trim());
}

export function findArea(pincode: string | undefined | null): Area | undefined {
  if (!pincode) return undefined;
  return AREAS.find((a) => a.pincode === pincode.trim());
}

/**
 * Rough service radius around the farm hub, in kilometres. Used purely to
 * draw the coverage overlay on the address map picker — real gating still
 * runs off the pincode allowlist above.
 */
export const COVERAGE_RADIUS_KM = 28;
export const COVERAGE_CENTER = FARM_HUB;

export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function isWithinCoverageRadius(pt: { lat: number; lng: number }): boolean {
  return haversineKm(COVERAGE_CENTER, pt) <= COVERAGE_RADIUS_KM;
}
