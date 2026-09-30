import { useEffect, useMemo } from "react";
import L from "leaflet";
import { Circle, MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { FARM_HUB } from "@/lib/google-maps";

type Point = { lat: number; lng: number };

const pinIcon = L.divIcon({
  className: "veggiedoor-map-pin",
  html: '<span aria-hidden="true"></span>',
  iconSize: [26, 34],
  iconAnchor: [13, 34],
});

function EditablePin({ point, onChange }: { point: Point; onChange: (point: Point) => void }) {
  const map = useMap();
  useEffect(() => {
    map.invalidateSize();
    if (!map.getBounds().pad(-0.2).contains([point.lat, point.lng])) {
      map.panTo([point.lat, point.lng]);
    }
  }, [map, point.lat, point.lng]);

  useMapEvents({ click: ({ latlng }) => onChange(latlng) });
  return (
    <Marker
      position={[point.lat, point.lng]}
      icon={pinIcon}
      draggable
      title="Delivery zone centre"
      eventHandlers={{
        dragend: (event) => {
          const next = event.target.getLatLng();
          onChange({ lat: next.lat, lng: next.lng });
        },
      }}
    />
  );
}

export function DeliveryZoneMapEditor({
  latitude,
  longitude,
  radiusKm,
  onChange,
}: {
  latitude: number | null;
  longitude: number | null;
  radiusKm: number;
  onChange: (point: Point) => void;
}) {
  const point = useMemo(
    () => ({ lat: latitude ?? FARM_HUB.lat, lng: longitude ?? FARM_HUB.lng }),
    [latitude, longitude],
  );

  return (
    <div className="relative isolate h-72 overflow-hidden rounded-lg border border-border sm:h-80">
      <MapContainer
        center={[point.lat, point.lng]}
        zoom={latitude != null && longitude != null ? 13 : 11}
        zoomControl
        scrollWheelZoom={false}
        className="h-full w-full"
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />
        <Circle
          center={[point.lat, point.lng]}
          radius={radiusKm * 1000}
          pathOptions={{
            color: "var(--primary)",
            fillColor: "var(--primary)",
            fillOpacity: 0.14,
            weight: 2,
          }}
        />
        <EditablePin point={point} onChange={onChange} />
      </MapContainer>
      <p className="pointer-events-none absolute left-3 top-3 z-[500] rounded-md border border-border bg-card/95 px-3 py-2 text-xs font-medium text-foreground shadow-sm">
        Tap the map or drag the pin to set the zone centre
      </p>
    </div>
  );
}