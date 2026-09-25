import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type DeliverySelectionState = {
  pincode: string | null;
  label: string | null;
  lat: number | null;
  lng: number | null;
  zoneId: string | null;
  select: (pincode: string, label: string, details?: { lat?: number | null; lng?: number | null; zoneId?: string | null }) => void;
  clear: () => void;
};

export const useDeliverySelection = create<DeliverySelectionState>()(
  persist(
    (set) => ({
      pincode: null,
      label: null,
      lat: null,
      lng: null,
      zoneId: null,
      select: (pincode, label, details) =>
        set({
          pincode: pincode.trim(),
          label: label.trim(),
          lat: details?.lat ?? null,
          lng: details?.lng ?? null,
          zoneId: details?.zoneId ?? null,
        }),
      clear: () => set({ pincode: null, label: null, lat: null, lng: null, zoneId: null }),
    }),
    {
      name: "veggiedoor:delivery-selection",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);