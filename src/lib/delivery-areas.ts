// Shared delivery coverage config. Sourced from the Jammu neighbourhoods we
// currently operate in — reused by the /delivery-areas page, the checkout
// coverage gate, and the address map picker overlay.

import { FARM_HUB } from "@/lib/google-maps";

export type Area = { name: string; pincode: string; window: string };

export const AREAS: Area[] = [
  { name: "Gandhi Nagar", pincode: "180004", window: "60–90 min" },
  { name: "Trikuta Nagar", pincode: "180012", window: "60–90 min" },
  { name: "Channi Himmat", pincode: "180015", window: "90–120 min" },
  { name: "Bahu Fort", pincode: "180006", window: "90–120 min" },
  { name: "Talab Tillo", pincode: "180002", window: "60–90 min" },
  { name: "Rehari Colony", pincode: "180005", window: "60–90 min" },
  { name: "Janipur", pincode: "180007", window: "90–120 min" },
  { name: "Bakshi Nagar", pincode: "180001", window: "60–90 min" },
  { name: "Sainik Colony", pincode: "180011", window: "90–120 min" },
  { name: "Nanak Nagar", pincode: "180004", window: "60–90 min" },
  { name: "Digiana", pincode: "180010", window: "120 min" },
  { name: "Greater Kailash", pincode: "180011", window: "90 min" },
  { name: "Roop Nagar", pincode: "180013", window: "90 min" },
  { name: "Sarwal", pincode: "180005", window: "60–90 min" },
  { name: "Shastri Nagar", pincode: "180004", window: "60–90 min" },
  { name: "Paloura", pincode: "181121", window: "120 min" },
  { name: "Miran Sahib", pincode: "181101", window: "120–150 min" },
  { name: "R.S. Pura", pincode: "181102", window: "150 min" },
  { name: "Bishnah", pincode: "181132", window: "150 min" },
  { name: "Akhnoor", pincode: "181201", window: "180 min" },
  { name: "Nagrota", pincode: "181221", window: "120 min" },
  { name: "Samba", pincode: "184121", window: "180 min" },
];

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
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function isWithinCoverageRadius(pt: { lat: number; lng: number }): boolean {
  return haversineKm(COVERAGE_CENTER, pt) <= COVERAGE_RADIUS_KM;
}