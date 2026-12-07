import { createServerFn } from "@tanstack/react-start";

const GEOCODING_URL = "https://maps.googleapis.com/maps/api/geocode/json";

type Component = { long_name: string; short_name: string; types: string[] };
type GeocodeResult = {
  geometry: { location: { lat: number; lng: number } };
  formatted_address: string;
  address_components: Component[];
};
type GeocodeResponse = { status: string; results: GeocodeResult[] };

function findComponent(comps: Component[], type: string): string | undefined {
  return comps.find((c) => c.types.includes(type))?.long_name;
}

export type GeocodeHit = {
  lat: number;
  lng: number;
  formatted: string;
  line1?: string;
  city?: string;
  state?: string;
  pincode?: string;
  country?: string;
};

function normalise(r: GeocodeResult): GeocodeHit {
  const c = r.address_components;
  const street =
    [findComponent(c, "street_number"), findComponent(c, "route")].filter(Boolean).join(" ") ||
    findComponent(c, "premise") ||
    findComponent(c, "sublocality_level_1") ||
    findComponent(c, "neighborhood");
  return {
    lat: r.geometry.location.lat,
    lng: r.geometry.location.lng,
    formatted: r.formatted_address,
    line1: street,
    city:
      findComponent(c, "locality") ??
      findComponent(c, "administrative_area_level_2") ??
      findComponent(c, "sublocality_level_1"),
    state: findComponent(c, "administrative_area_level_1"),
    pincode: findComponent(c, "postal_code"),
    country: findComponent(c, "country"),
  };
}

async function callGeocodingApi(query: URLSearchParams): Promise<GeocodeHit | null> {
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return null;

  query.set("key", key);
  try {
    const res = await fetch(`${GEOCODING_URL}?${query}`, {
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) {
      console.warn("[geocode] Google Maps HTTP status", res.status);
      return null;
    }
    const body = (await res.json()) as GeocodeResponse;
    if (body.status !== "OK" || !body.results?.[0]) {
      if (body.status !== "ZERO_RESULTS") console.warn("[geocode] Google Maps status", body.status);
      return null;
    }
    return normalise(body.results[0]);
  } catch {
    // Fetch errors can contain the request URL, which includes the server key.
    console.warn("[geocode] Google Maps request did not complete");
    return null;
  }
}

/** Forward geocode a free-text address (e.g. "180004, Jammu"). */
export const geocodeAddress = createServerFn({ method: "POST" })
  .inputValidator((input: { query: string }) => {
    if (!input?.query || typeof input.query !== "string" || input.query.length > 200) {
      throw new Error("Invalid query");
    }
    return input;
  })
  .handler(async ({ data }) => {
    return callGeocodingApi(new URLSearchParams({ address: data.query, region: "in" }));
  });

/** Reverse geocode a coordinate (map drag / current-location). */
export const reverseGeocode = createServerFn({ method: "POST" })
  .inputValidator((input: { lat: number; lng: number }) => {
    if (
      !Number.isFinite(input?.lat) ||
      !Number.isFinite(input?.lng) ||
      Math.abs(input.lat) > 90 ||
      Math.abs(input.lng) > 180
    ) {
      throw new Error("Invalid coordinates");
    }
    return input;
  })
  .handler(async ({ data }) => {
    return callGeocodingApi(new URLSearchParams({ latlng: `${data.lat},${data.lng}` }));
  });
