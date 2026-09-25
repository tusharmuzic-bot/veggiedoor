import { lazy, Suspense } from "react";
import type { AddressPick } from "./AddressAutocomplete";

type Props = {
  lat: number | null;
  lng: number | null;
  onChange: (pick: AddressPick & { lat: number; lng: number }) => void;
  className?: string;
};

const ClientMap = lazy(() =>
  import("./AddressMapPickerClient").then((module) => ({ default: module.AddressMapPickerClient })),
);

export function AddressMapPicker(props: Props) {
  if (typeof window === "undefined") {
    return <div className={`h-64 animate-pulse rounded-2xl border border-border/70 bg-muted sm:h-56 ${props.className ?? ""}`} />;
  }
  return (
    <Suspense fallback={<div className={`h-64 animate-pulse rounded-2xl border border-border/70 bg-muted sm:h-56 ${props.className ?? ""}`} />}>
      <ClientMap {...props} />
    </Suspense>
  );
}