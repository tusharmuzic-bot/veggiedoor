import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Briefcase, CheckCircle2, Home, Loader2, MapPin, Navigation, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { deliveryZonesQuery } from "@/lib/delivery-zones";
import { findCoveringZone } from "@/lib/coverage";
import { useDeliverySelection } from "@/lib/delivery-selection";
import { AddressAutocomplete, type AddressPick } from "./AddressAutocomplete";
import { AddressMapPicker } from "./AddressMapPicker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type SavedLocation = {
  id: string;
  label: string;
  recipient_name: string;
  phone: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  zone_id: string | null;
  is_default: boolean;
};

type LocationDraft = Omit<SavedLocation, "id" | "zone_id" | "is_default"> & { label: "home" | "work" | "other" };

const GUEST_KEY = "veggiedoor:guest-addresses";
const emptyDraft: LocationDraft = {
  label: "home",
  recipient_name: "",
  phone: "",
  line1: "",
  line2: "",
  landmark: "",
  city: "Jammu",
  state: "Jammu & Kashmir",
  pincode: "",
  latitude: null,
  longitude: null,
};

function readGuestLocations(): SavedLocation[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(localStorage.getItem(GUEST_KEY) ?? "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeGuestLocations(locations: SavedLocation[]) {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(locations));
  } catch {
    // Location selection still works when browser storage is unavailable.
  }
}

export function DeliveryLocationSheet({ mobile = false }: { mobile?: boolean }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<LocationDraft>(emptyDraft);
  const [guestLocations, setGuestLocations] = useState<SavedLocation[]>([]);
  const selectedLabel = useDeliverySelection((state) => state.label);
  const selectedPincode = useDeliverySelection((state) => state.pincode);
  const selectedZoneId = useDeliverySelection((state) => state.zoneId);
  const select = useDeliverySelection((state) => state.select);
  const { data: zones = [] } = useQuery(deliveryZonesQuery);

  useEffect(() => setGuestLocations(readGuestLocations()), []);

  useEffect(() => {
    if (!user || guestLocations.length === 0) return;
    let cancelled = false;
    void (async () => {
      const rows = guestLocations.map(({ id: _id, ...location }) => ({ ...location, user_id: user.id }));
      const { error } = await supabase.from("addresses").insert(rows);
      if (error || cancelled) return;
      writeGuestLocations([]);
      setGuestLocations([]);
      void queryClient.invalidateQueries({ queryKey: ["delivery-sheet-addresses", user.id] });
      void queryClient.invalidateQueries({ queryKey: ["addresses", user.id] });
      void queryClient.invalidateQueries({ queryKey: ["checkout-addresses", user.id] });
    })();
    return () => { cancelled = true; };
  }, [guestLocations, queryClient, user]);

  const accountLocations = useQuery({
    queryKey: ["delivery-sheet-addresses", user?.id],
    enabled: open && !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("addresses")
        .select("id,label,recipient_name,phone,line1,line2,landmark,city,state,pincode,latitude,longitude,zone_id,is_default")
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as SavedLocation[];
    },
  });
  const locations = user ? accountLocations.data ?? [] : guestLocations;
  const coverage = useMemo(
    () => findCoveringZone(zones, draft.latitude, draft.longitude, draft.pincode),
    [zones, draft.latitude, draft.longitude, draft.pincode],
  );

  const save = useMutation({
    mutationFn: async () => {
      if (!coverage.covered || !coverage.zone) throw new Error("Choose an address inside a delivery area.");
      const row = {
        ...draft,
        label: draft.label,
        zone_id: coverage.zone.id,
        is_default: locations.length === 0,
      };
      if (!user) {
        const next: SavedLocation[] = [{ ...row, id: crypto.randomUUID() }, ...guestLocations];
        writeGuestLocations(next);
        setGuestLocations(next);
        return next[0];
      }
      const { data, error } = await supabase
        .from("addresses")
        .insert({ ...row, user_id: user.id })
        .select("id,label,recipient_name,phone,line1,line2,landmark,city,state,pincode,latitude,longitude,zone_id,is_default")
        .single();
      if (error) throw error;
      return data as SavedLocation;
    },
    onSuccess: (location) => {
      select(location.pincode, `${location.label} · ${location.line1}, ${location.city}`, {
        lat: location.latitude,
        lng: location.longitude,
        zoneId: location.zone_id,
      });
      if (user) void queryClient.invalidateQueries({ queryKey: ["delivery-sheet-addresses", user.id] });
      setDraft(emptyDraft);
      setAdding(false);
      setOpen(false);
    },
  });

  const removeGuest = (id: string) => {
    const next = guestLocations.filter((location) => location.id !== id);
    setGuestLocations(next);
    writeGuestLocations(next);
  };

  const choose = (location: SavedLocation) => {
    const match = findCoveringZone(zones, location.latitude, location.longitude, location.pincode);
    if (!match.covered || !match.zone) return;
    select(location.pincode, `${location.label} · ${location.line1}, ${location.city}`, {
      lat: location.latitude,
      lng: location.longitude,
      zoneId: match.zone.id,
    });
    setOpen(false);
  };

  const selectedZone = zones.find((zone) => zone.id === selectedZoneId)
    ?? zones.find((zone) => zone.pincode === selectedPincode);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        onClick={() => setOpen(true)}
        className={mobile
          ? "grid h-auto w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-0 py-1 text-left"
          : "hidden h-auto max-w-56 grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-lg px-2 py-1 text-left md:grid"}
        aria-label={`${selectedLabel ? `Deliver to ${selectedLabel}` : "Set delivery location"}. Change location`}
      >
        <span className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary"><MapPin className="size-4" /></span>
        <span className="min-w-0">
          <span className="block truncate text-xs font-bold text-foreground">{selectedZone ? `Delivery in ${selectedZone.eta_window}` : "Set delivery location"}</span>
          <span className="block truncate text-[11px] font-normal text-muted-foreground">{selectedLabel ?? "Search or use your current location"}</span>
        </span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-auto bottom-0 max-h-[92dvh] w-full translate-y-0 overflow-y-auto rounded-t-2xl border-x-0 border-b-0 p-0 sm:left-auto sm:right-0 sm:top-0 sm:h-dvh sm:max-h-dvh sm:max-w-lg sm:translate-x-0 sm:rounded-none sm:border-l sm:border-t-0">
          <DialogHeader className="sticky top-0 z-20 border-b border-border/60 bg-card px-5 py-4 pr-12 text-left">
            <DialogTitle>Choose delivery location</DialogTitle>
            <DialogDescription>Search, drop a pin, or choose one of your saved addresses.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 p-4 sm:p-5">
            {!adding ? (
              <>
                <Button type="button" onClick={() => setAdding(true)} className="h-12 justify-start rounded-lg">
                  <Plus className="size-4" /> Add a new address
                </Button>
                <div className="grid gap-2">
                  <p className="text-xs font-semibold uppercase text-muted-foreground">Saved addresses</p>
                  {accountLocations.isLoading ? <Loader2 className="mx-auto my-6 size-5 animate-spin text-primary" /> : null}
                  {locations.map((location) => {
                    const match = findCoveringZone(zones, location.latitude, location.longitude, location.pincode);
                    const Icon = location.label === "work" ? Briefcase : Home;
                    return (
                      <div key={location.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-lg border border-border/70 bg-card p-3">
                        <span className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary"><Icon className="size-4" /></span>
                        <button type="button" disabled={!match.covered} onClick={() => choose(location)} className="min-w-0 text-left disabled:opacity-55">
                          <span className="block text-sm font-semibold capitalize text-foreground">{location.label}{location.is_default ? " · Default" : ""}</span>
                          <span className="block truncate text-xs text-muted-foreground">{location.line1}, {location.city} {location.pincode}</span>
                          <span className={`mt-1 block text-xs font-semibold ${match.covered ? "text-primary" : "text-destructive"}`}>{match.covered ? `We deliver here · ${match.zone?.eta_window}` : "Outside our delivery area"}</span>
                        </button>
                        {!user ? <Button type="button" size="icon" variant="ghost" aria-label={`Delete ${location.label} address`} onClick={() => removeGuest(location.id)}><Trash2 className="size-4" /></Button> : null}
                      </div>
                    );
                  })}
                  {!accountLocations.isLoading && locations.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No saved addresses yet.</p> : null}
                </div>
              </>
            ) : (
              <form className="grid gap-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
                <AddressAutocomplete onPick={(pick: AddressPick) => setDraft((current) => ({ ...current, line1: pick.line1 ?? current.line1, city: pick.city ?? current.city, state: pick.state ?? current.state, pincode: pick.pincode ?? current.pincode, latitude: pick.lat ?? current.latitude, longitude: pick.lng ?? current.longitude }))} />
                <AddressMapPicker lat={draft.latitude} lng={draft.longitude} onChange={(pick) => setDraft((current) => ({ ...current, line1: pick.line1 ?? current.line1, city: pick.city ?? current.city, state: pick.state ?? current.state, pincode: pick.pincode ?? current.pincode, latitude: pick.lat, longitude: pick.lng }))} />
                <div className={`flex items-center gap-2 rounded-lg border p-3 text-sm font-semibold ${coverage.covered ? "border-primary/30 bg-primary/5 text-primary" : "border-border bg-muted/40 text-muted-foreground"}`}>
                  {coverage.covered ? <CheckCircle2 className="size-4" /> : <Navigation className="size-4" />}
                  {coverage.covered ? `We deliver here · ${coverage.zone?.eta_window}` : "Choose a covered location on the map or enter its PIN code."}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(["home", "work", "other"] as const).map((label) => <Button key={label} type="button" variant={draft.label === label ? "secondary" : "outline"} onClick={() => setDraft({ ...draft, label })} className="capitalize">{label}</Button>)}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <LocationField label="Name" value={draft.recipient_name} onChange={(value) => setDraft({ ...draft, recipient_name: value })} />
                  <LocationField label="Phone" value={draft.phone} onChange={(value) => setDraft({ ...draft, phone: value.replace(/\D/g, "").slice(0, 10) })} />
                  <LocationField label="Flat / house / street" value={draft.line1} onChange={(value) => setDraft({ ...draft, line1: value })} />
                  <LocationField label="Landmark" value={draft.landmark ?? ""} onChange={(value) => setDraft({ ...draft, landmark: value })} />
                  <LocationField label="City" value={draft.city} onChange={(value) => setDraft({ ...draft, city: value })} />
                  <LocationField label="PIN code" value={draft.pincode} onChange={(value) => setDraft({ ...draft, pincode: value.replace(/\D/g, "").slice(0, 6) })} />
                </div>
                {save.error ? <p className="text-sm font-medium text-destructive" role="alert">{save.error.message}</p> : null}
                <div className="grid grid-cols-2 gap-2">
                  <Button type="button" variant="outline" onClick={() => setAdding(false)}>Back</Button>
                  <Button type="submit" disabled={save.isPending || !coverage.covered || draft.recipient_name.trim().length < 2 || !/^\d{10}$/.test(draft.phone) || draft.line1.trim().length < 3}>{save.isPending ? <Loader2 className="size-4 animate-spin" /> : null}Save address</Button>
                </div>
              </form>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function LocationField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="grid gap-1 text-xs font-medium text-foreground">{label}<input value={value} onChange={(event) => onChange(event.target.value)} className="min-h-11 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" /></label>;
}