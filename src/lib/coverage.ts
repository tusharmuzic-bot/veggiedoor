import type { DeliveryZone } from "@/lib/delivery-zones";

export type DeliveryPoint = { lat: number; lng: number };

export type CoverageResult = {
  covered: boolean;
  zone: DeliveryZone | null;
  distanceKm: number | null;
  matchedBy: "radius" | "pincode" | null;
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
  const active = (zones ?? []).filter((zone) => zone.is_serviceable);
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
      .sort((a, b) => a.distanceKm - b.distanceKm);
    const nearest = radiusMatches[0];
    if (nearest) {
      return { covered: true, zone: nearest.zone, distanceKm: nearest.distanceKm, matchedBy: "radius" };
    }
  }

  const normalizedPin = pincode?.trim();
  const pincodeZone = normalizedPin
    ? active.find((zone) => zone.pincode === normalizedPin)
    : undefined;
  if (pincodeZone) {
    return { covered: true, zone: pincodeZone, distanceKm: null, matchedBy: "pincode" };
  }
  return { covered: false, zone: null, distanceKm: null, matchedBy: null };
}