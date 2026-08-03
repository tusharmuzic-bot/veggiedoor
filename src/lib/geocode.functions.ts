import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Geocoding via the Lovable connector gateway. The browser key is
// referrer-restricted to Maps JS + Places only; server-side geocoding must
// route through the gateway with the connection key.

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_maps";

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

async function callGateway(qs: string): Promise<GeocodeHit | null> {
  const lovableKey = process.env.LOVABLE_API_KEY;
  const mapsKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!lovableKey || !mapsKey) {
    console.warn("[geocode] gateway env missing", {
      hasLovableKey: !!lovableKey,
      hasMapsKey: !!mapsKey,
    });
    return null;
  }
  const t0 = Date.now();
  const res = await fetch(`${GATEWAY_URL}/maps/api/geocode/json?${qs}`, {
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": mapsKey,
    },
  });
  const ms = Date.now() - t0;
  if (!res.ok) {
    const body = await res.text();
    console.error("[geocode] gateway http error", {
      status: res.status,
      ms,
      body: body.slice(0, 500),
    });
    return null;
  }
  const body = (await res.json()) as GeocodeResponse;
  if (body.status !== "OK" || body.results.length === 0) {
    console.warn("[geocode] gateway non-ok status", {
      status: body.status,
      ms,
      resultCount: body.results.length,
    });
    return null;
  }
  console.info("[geocode] gateway ok", { ms, resultCount: body.results.length });
  return normalise(body.results[0]);
}

/** Forward geocode a free-text address (e.g. "180004, Jammu"). */
export const geocodeAddress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { query: string }) => {
    if (!input?.query || typeof input.query !== "string" || input.query.length > 200) {
      throw new Error("Invalid query");
    }
    return input;
  })
  .handler(async ({ data }) => {
    return callGateway(`address=${encodeURIComponent(data.query)}&region=in`);
  });

/** Reverse geocode a coordinate (map drag / current-location). */
export const reverseGeocode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { lat: number; lng: number }) => {
    if (
      typeof input?.lat !== "number" ||
      typeof input?.lng !== "number" ||
      Math.abs(input.lat) > 90 ||
      Math.abs(input.lng) > 180
    ) {
      throw new Error("Invalid coordinates");
    }
    return input;
  })
  .handler(async ({ data }) => {
    return callGateway(`latlng=${data.lat},${data.lng}`);
  });
