import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { useEffect } from 'react';

// Fix for default marker icons in Leaflet with React
// @ts-ignore
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom icons
const riderIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const orderIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-orange.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

interface RiderLiveMapProps {
  activeOrders: any[];
  riderCoords: { lat: number; lng: number } | null;
  isOnline: boolean;
}

// Component to auto-center the map when coordinates change
function MapController({ coords, orders }: { coords: { lat: number; lng: number } | null, orders: any[] }) {
  const map = useMap();
  
  useEffect(() => {
    if (coords) {
      map.setView([coords.lat, coords.lng], 14);
    } else if (orders.length > 0) {
      // If no rider coords yet, center on the first order
      const firstOrder = orders[0];
      const addr = firstOrder.address_snapshot;
      // In a real app, we'd have lat/lng on the order. For now, if missing, we'll just center on Jammu
      if (addr?.lat && addr?.lng) {
        map.setView([addr.lat, addr.lng], 14);
      }
    }
  }, [coords, map, orders]);
  
  return null;
}

export default function RiderLiveMap({ activeOrders, riderCoords, isOnline }: RiderLiveMapProps) {
  // Default to Jammu coordinates
  const center: [number, number] = [32.733, 74.864];

  return (
    <MapContainer 
      center={center} 
      zoom={13} 
      style={{ height: '100%', width: '100%' }}
      zoomControl={false}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      />
      
      {riderCoords && (
        <Marker position={[riderCoords.lat, riderCoords.lng]} icon={riderIcon}>
          <Popup>
            <div className="text-xs font-bold">You are here</div>
          </Popup>
        </Marker>
      )}

      {activeOrders.map(order => {
        const addr = order.address_snapshot;
        if (!addr?.lat || !addr?.lng) return null;
        
        return (
          <Marker 
            key={order.id} 
            position={[addr.lat, addr.lng]} 
            icon={orderIcon}
          >
            <Popup>
              <div className="text-xs">
                <p className="font-bold text-primary">Order #{order.order_number}</p>
                <p className="font-medium">{addr.recipient_name}</p>
                <p className="text-muted-foreground mt-1">{addr.line1}</p>
              </div>
            </Popup>
          </Marker>
        );
      })}

      <MapController coords={riderCoords} orders={activeOrders} />
    </MapContainer>
  );
}
