import type { DeliveryZone } from "@/lib/delivery-zones";
import { COVERAGE_CENTER, COVERAGE_RADIUS_KM } from "@/lib/delivery-areas";

export type DeliveryPoint = { lat: number; lng: number };

export type CoverageResult = {
  covered: boolean;
  zone: DeliveryZone | null;
  distanceKm: number | null;
  matchedBy: "radius" | "pincode" | "service-radius" | null;
};

export function haversineKm(a: DeliveryPoint, b: DeliveryPoint): number {
  const radius = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(value));
}

export function findCoveringZone(
  zones: DeliveryZone[] | undefined,
  lat?: number | null,
  lng?: number | null,
  pincode?: string | null,
): CoverageResult {
  const now = Date.now();
  const active = (zones ?? []).filter(
    (zone) => zone.is_serviceable && (!zone.paused_until || Date.parse(zone.paused_until) <= now),
  );
  if (lat != null && lng != null) {
    const radiusMatches = active
      .filter(
        (zone) => zone.latitude != null && zone.longitude != null && (zone.radius_km ?? 0) > 0,
      )
      .map((zone) => ({
        zone,
        distanceKm: haversineKm(
          { lat, lng },
          { lat: Number(zone.latitude), lng: Number(zone.longitude) },
        ),
      }))
      .filter(({ zone, distanceKm }) => distanceKm <= Number(zone.radius_km))
      .sort((a, b) => (b.zone.priority ?? 0) - (a.zone.priority ?? 0) || a.distanceKm - b.distanceKm || a.zone.sort_order - b.zone.sort_order);
    const nearest = radiusMatches[0];
    if (nearest) {
      return { covered: true, zone: nearest.zone, distanceKm: nearest.distanceKm, matchedBy: "radius" };
    }
  }

  const normalizedPin = pincode?.trim();
  const pincodeZone = normalizedPin
    ? active
        .filter((zone) => zone.pincode === normalizedPin)
        .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || a.sort_order - b.sort_order)[0]
    : undefined;
  if (pincodeZone) {
    return { covered: true, zone: pincodeZone, distanceKm: null, matchedBy: "pincode" };
  }

  // Until an admin adds a centre to each legacy zone, keep validation aligned
  // with the broad service circle shoppers can see on the map.
  if (lat != null && lng != null && active.length > 0) {
    const distanceKm = haversineKm({ lat, lng }, COVERAGE_CENTER);
    if (distanceKm <= COVERAGE_RADIUS_KM) {
      const fallbackZone = active.find((zone) => zone.pincode === normalizedPin) ?? active[0];
      return { covered: true, zone: fallbackZone, distanceKm, matchedBy: "service-radius" };
    }
  }
  return { covered: false, zone: null, distanceKm: null, matchedBy: null };
}