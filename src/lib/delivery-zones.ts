import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AREAS, type Area } from "@/lib/delivery-areas";

export type DeliveryZone = {
  id: string;
  name: string;
  slug: string;
  pincode: string;
  eta_window: string;
  delivery_mode: "instant" | "scheduled";
  is_serviceable: boolean;
  delivery_fee_override: number | null;
  sort_order: number;
  latitude: number | null;
  longitude: number | null;
  radius_km: number | null;
  priority: number;
  express_delivery_fee_override: number | null;
  free_delivery_threshold_override: number | null;
  minimum_order_value: number;
  surcharge: number;
  daily_order_capacity: number | null;
  auto_pause_when_full: boolean;
  operating_days: number[];
  opens_at: string | null;
  closes_at: string | null;
  paused_until: string | null;
  customer_notice: string | null;
};

export const DELIVERY_ZONE_COLUMNS = "id,name,slug,pincode,eta_window,delivery_mode,is_serviceable,delivery_fee_override,sort_order,latitude,longitude,radius_km,priority,express_delivery_fee_override,free_delivery_threshold_override,minimum_order_value,surcharge,daily_order_capacity,auto_pause_when_full,operating_days,opens_at,closes_at,paused_until,customer_notice";

/** Fallback list used only when the admin-managed zones cannot be read. */
const FALLBACK_ZONES: DeliveryZone[] = AREAS.map((area: Area, index) => ({
  id: area.slug,
  name: area.name,
  slug: area.slug,
  pincode: area.pincode,
  eta_window: area.window,
  delivery_mode: "instant",
  is_serviceable: true,
  delivery_fee_override: null,
  sort_order: index + 1,
  latitude: null,
  longitude: null,
  radius_km: 3,
  priority: 0,
  express_delivery_fee_override: null,
  free_delivery_threshold_override: null,
  minimum_order_value: 0,
  surcharge: 0,
  daily_order_capacity: null,
  auto_pause_when_full: true,
  operating_days: [0, 1, 2, 3, 4, 5, 6],
  opens_at: null,
  closes_at: null,
  paused_until: null,
  customer_notice: null,
}));

export async function fetchDeliveryZones(): Promise<DeliveryZone[]> {
  const { data, error } = await supabase
    .from("delivery_zones")
    .select(DELIVERY_ZONE_COLUMNS)
    .order("priority", { ascending: false })
    .order("sort_order", { ascending: true });

  if (error || !data || data.length === 0) return FALLBACK_ZONES;
  return data as DeliveryZone[];
}

export const deliveryZonesQuery = queryOptions({
  queryKey: ["delivery-zones"],
  queryFn: fetchDeliveryZones,
  staleTime: 60_000,
});

export function findZoneByPincode(
  zones: DeliveryZone[] | undefined,
  pincode: string | null | undefined,
): DeliveryZone | undefined {
  if (!pincode) return undefined;
  const value = pincode.trim();
  return zones?.find((zone) => zone.pincode === value && zone.is_serviceable);
}
