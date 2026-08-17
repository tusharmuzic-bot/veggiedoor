import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { updateRiderLocation } from "@/lib/rider.functions";

export function useRiderLocation(isOnline: boolean) {
  const updateLocation = useServerFn(updateRiderLocation);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (!isOnline || !("geolocation" in navigator)) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const newCoords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setCoords(newCoords);
        updateLocation({ data: newCoords }).catch(console.error);
      },
      (err) => console.error("Geolocation error:", err),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [isOnline, updateLocation]);

  return coords;
}
