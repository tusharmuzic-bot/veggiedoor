import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

type DeliverySelectionState = {
  pincode: string | null;
  label: string | null;
  select: (pincode: string, label: string) => void;
  clear: () => void;
};

export const useDeliverySelection = create<DeliverySelectionState>()(
  persist(
    (set) => ({
      pincode: null,
      label: null,
      select: (pincode, label) => set({ pincode: pincode.trim(), label: label.trim() }),
      clear: () => set({ pincode: null, label: null }),
    }),
    {
      name: "veggiedoor:delivery-selection",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);