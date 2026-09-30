import { lazy, Suspense } from "react";

type Props = {
  latitude: number | null;
  longitude: number | null;
  radiusKm: number;
  onChange: (point: { lat: number; lng: number }) => void;
};

const ClientMap = lazy(() =>
  import("./DeliveryZoneMapEditor").then((module) => ({ default: module.DeliveryZoneMapEditor })),
);

const fallback = <div className="h-72 animate-pulse rounded-lg border border-border bg-muted sm:h-80" />;

export function DeliveryZoneMap(props: Props) {
  if (typeof window === "undefined") return fallback;
  return <Suspense fallback={fallback}><ClientMap {...props} /></Suspense>;
}