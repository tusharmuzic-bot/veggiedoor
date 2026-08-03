import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Loader2, MapPin, AlertCircle } from "lucide-react";
import { loadGoogleMaps } from "@/lib/google-maps";
import { useServerFn } from "@tanstack/react-start";
import { geocodeAddress } from "@/lib/geocode.functions";

export type AddressPick = {
  line1?: string;
  city?: string;
  state?: string;
  pincode?: string;
  lat?: number;
  lng?: number;
  formatted?: string;
};

type Suggestion = {
  placeId: string;
  primary: string;
  secondary: string;
};

type Props = {
  onPick: (pick: AddressPick) => void;
  placeholder?: string;
  className?: string;
};

/**
 * Places API (New) autocomplete input. Fetches suggestions via
 * AutocompleteSuggestion (browser key), then resolves the chosen place
 * via the geocode gateway (which returns structured address components
 * plus coordinates). Fails silently if Maps is unavailable — parent form
 * still works as manual entry.
 */
export function AddressAutocomplete({
  onPick,
  placeholder = "Search your address",
  className,
}: Props) {
  const [ready, setReady] = useState<"loading" | "ready" | "failed">("loading");
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [resolving, setResolving] = useState(false);
  const sessionRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const placesLibRef = useRef<google.maps.PlacesLibrary | null>(null);
  const debounceRef = useRef<number | null>(null);
  const geocode = useServerFn(geocodeAddress);

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps().then(async (maps) => {
      if (cancelled) return;
      if (!maps) {
        setReady("failed");
        return;
      }
      try {
        const lib = (await maps.importLibrary("places")) as google.maps.PlacesLibrary;
        placesLibRef.current = lib;
        sessionRef.current = new lib.AutocompleteSessionToken();
        setReady("ready");
      } catch {
        setReady("failed");
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (ready !== "ready") return;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const q = query.trim();
    if (q.length < 3) {
      setSuggestions([]);
      return;
    }
    debounceRef.current = window.setTimeout(async () => {
      const lib = placesLibRef.current;
      const token = sessionRef.current;
      if (!lib || !token) return;
      try {
        const { suggestions: raw } = await lib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: q,
          sessionToken: token,
          includedRegionCodes: ["in"],
        });
        setSuggestions(
          raw
            .map((s) => s.placePrediction)
            .filter((p): p is NonNullable<typeof p> => !!p)
            .slice(0, 6)
            .map((p) => ({
              placeId: p.placeId,
              primary: p.mainText?.toString() ?? p.text.toString(),
              secondary: p.secondaryText?.toString() ?? "",
            })),
        );
        setOpen(true);
      } catch (err) {
        console.warn("[autocomplete]", err);
      }
    }, 250);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [query, ready]);

  async function choose(s: Suggestion) {
    setResolving(true);
    setOpen(false);
    setQuery(`${s.primary}${s.secondary ? `, ${s.secondary}` : ""}`);
    try {
      const hit = await geocode({ data: { query: `${s.primary} ${s.secondary}`.trim() } });
      if (hit) {
        onPick({
          line1: hit.line1 ?? s.primary,
          city: hit.city,
          state: hit.state,
          pincode: hit.pincode,
          lat: hit.lat,
          lng: hit.lng,
          formatted: hit.formatted,
        });
      } else {
        onPick({ line1: s.primary, formatted: `${s.primary}, ${s.secondary}` });
      }
    } finally {
      setResolving(false);
      // Refresh session token so billing groups each search+pick.
      if (placesLibRef.current) {
        sessionRef.current = new placesLibRef.current.AutocompleteSessionToken();
      }
    }
  }

  if (ready === "failed") {
    return (
      <div
        className={`flex items-start gap-2 rounded-2xl border border-border/60 bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground ${className ?? ""}`}
      >
        <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
        <span>
          Address search isn't loading right now. No problem — just fill the fields below manually.
        </span>
      </div>
    );
  }

  return (
    <div className={`relative ${className ?? ""}`}>
      <div className="flex items-center gap-2 rounded-2xl border border-border/70 bg-background px-3 focus-within:ring-2 focus-within:ring-primary/30">
        {resolving ? (
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        ) : (
          <Search className="size-4 text-muted-foreground" />
        )}
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          placeholder={ready === "loading" ? "Loading address search…" : placeholder}
          disabled={ready !== "ready"}
          className="w-full bg-transparent py-3 text-sm outline-none disabled:opacity-60"
          aria-autocomplete="list"
          aria-expanded={open}
        />
      </div>
      {open && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-30 mt-1 w-full overflow-hidden rounded-2xl border border-border/70 bg-card shadow-lg"
        >
          {suggestions.map((s) => (
            <li key={s.placeId}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(s);
                }}
                className="flex w-full items-start gap-2 px-3 py-2.5 text-left hover:bg-primary/5"
              >
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-foreground">
                    {s.primary}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {s.secondary}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
