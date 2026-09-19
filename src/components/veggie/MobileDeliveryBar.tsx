import { ChevronDown, MapPin, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { deliveryZonesQuery, findZoneByPincode } from "@/lib/delivery-zones";
import { useDeliverySelection } from "@/lib/delivery-selection";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type CachedAddress = {
  label?: string;
  line1?: string;
  city?: string;
  pincode?: string;
  is_default?: boolean;
};

const ADDRESS_CACHE_KEY = "veggiedoor:addresses-cache";

function readDefaultAddress(): CachedAddress | null {
  if (typeof window === "undefined") return null;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(ADDRESS_CACHE_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return null;
    return parsed.find((item) => item?.is_default) ?? parsed[0] ?? null;
  } catch {
    return null;
  }
}

export function MobileDeliveryBar() {
  const pincode = useDeliverySelection((state) => state.pincode);
  const selectedLabel = useDeliverySelection((state) => state.label);
  const select = useDeliverySelection((state) => state.select);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (pincode) return;
    const cached = readDefaultAddress();
    if (!cached?.pincode) return;
    const label = [cached.label, cached.line1, cached.city].filter(Boolean).join(" · ");
    select(cached.pincode, label || cached.pincode);
  }, [pincode, select]);

  const { data: zones } = useQuery(deliveryZonesQuery);
  const serviceable = useMemo(
    () => (zones ?? []).filter((zone) => zone.is_serviceable),
    [zones],
  );
  const area = mounted ? findZoneByPincode(serviceable, pincode) : undefined;
  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return serviceable;
    return serviceable.filter(
      (item) => item.name.toLowerCase().includes(term) || item.pincode.includes(term),
    );
  }, [query, serviceable]);

  const primary = area
    ? `Delivery in ${area.eta_window}`
    : pincode
      ? "Area not serviceable"
      : "Choose delivery location";
  const secondary = area
    ? selectedLabel || `${area.name} · ${area.pincode}`
    : pincode
      ? "VeggieDoor isn't available in this area yet"
      : "Check availability and delivery time";

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        onClick={() => setOpen(true)}
        className="grid h-auto w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-0 py-1 text-left md:hidden"
        aria-label={`${primary}. ${secondary}. Change location`}
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <MapPin className="size-4" aria-hidden />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-xs font-bold text-foreground">{primary}</span>
          <span className="block truncate text-[11px] font-normal text-muted-foreground">{secondary}</span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-auto bottom-0 max-h-[82dvh] w-full translate-y-0 rounded-t-2xl border-x-0 border-b-0 p-4 sm:left-1/2 sm:top-1/2 sm:max-w-md sm:-translate-y-1/2 sm:rounded-lg sm:border">
          <DialogHeader className="pr-8 text-left">
            <DialogTitle>Choose delivery location</DialogTitle>
            <DialogDescription>Delivery times come from the currently configured service area.</DialogDescription>
          </DialogHeader>
          <label className="flex min-h-11 items-center gap-2 rounded-lg border border-input bg-background px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="sr-only">Search by area or PIN code</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search area or PIN code"
              inputMode="search"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </label>
          <div className="no-scrollbar grid max-h-[55dvh] gap-1 overflow-y-auto" role="listbox" aria-label="Serviceable delivery areas">
            {matches.map((item) => (
              <Button
                key={item.slug}
                type="button"
                variant={item.pincode === pincode ? "secondary" : "ghost"}
                className="grid h-auto min-h-14 grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-lg px-3 py-2 text-left"
                onClick={() => {
                  select(item.pincode, `${item.name} · ${item.pincode}`);
                  setOpen(false);
                  setQuery("");
                }}
                role="option"
                aria-selected={item.pincode === pincode}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{item.name}</span>
                  <span className="block text-xs font-normal text-muted-foreground">PIN {item.pincode}</span>
                </span>
                <span className="shrink-0 text-xs font-semibold text-primary">{item.eta_window}</span>
              </Button>
            ))}
            {matches.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No serviceable area matches that search.</p>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}