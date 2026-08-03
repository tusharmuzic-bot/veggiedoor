import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { MapPin, Plus, Pencil, Trash2, Star, Home, Briefcase, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/veggie/Header";
import { Footer } from "@/components/veggie/Footer";
import { useScrollLock } from "@/hooks/use-scroll-lock";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { enqueueMutation, registerSyncHandler } from "@/lib/sync-queue";
import { AddressAutocomplete, type AddressPick } from "@/components/veggie/AddressAutocomplete";
import { AddressMapPicker } from "@/components/veggie/AddressMapPicker";

export const Route = createFileRoute("/_authenticated/account/addresses")({
  component: AddressesPage,
  head: () => ({
    meta: [{ title: "Address book · VeggieDoor" }, { name: "robots", content: "noindex" }],
  }),
});

type Address = {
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
  instructions: string | null;
  is_default: boolean;
};

type FormState = Omit<Address, "id" | "is_default"> & { id?: string; is_default: boolean };

const EMPTY: FormState = {
  label: "Home",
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
  instructions: "",
  is_default: false,
};

const ADDRESSES_CACHE_KEY = "veggiedoor:addresses-cache";

/**
 * The DB enforces `label IN ('home','work','other')` (addresses_label_check),
 * while the picker shows "Home" / "Work" / "Other". Normalise on write and
 * prettify on read so saves don't 400.
 */
function toDbLabel(label: string): string {
  const l = label.trim().toLowerCase();
  return l === "home" || l === "work" ? l : "other";
}

function prettyLabel(label: string): string {
  const l = (label ?? "").trim();
  return l ? l.charAt(0).toUpperCase() + l.slice(1).toLowerCase() : "Other";
}

/** Only queue offline — real server errors (validation, RLS) must surface. */
function isOfflineError(e: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const msg = e instanceof Error ? e.message : String(e);
  return /failed to fetch|network|load failed|timeout/i.test(msg);
}

function readCachedAddresses(): Address[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ADDRESSES_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Address[]) : [];
  } catch {
    return [];
  }
}

function writeCachedAddresses(data: Address[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ADDRESSES_CACHE_KEY, JSON.stringify(data));
  } catch {
    /* quota — silent */
  }
}

function AddressesPage() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<FormState | null>(null);

  // Register handlers once so queued mutations flush automatically when the
  // connection returns (see src/lib/sync-queue.ts).
  useEffect(() => {
    registerSyncHandler("address:save", async (payload) => {
      const form = payload as FormState;
      if (form.is_default) {
        await supabase.from("addresses").update({ is_default: false }).eq("user_id", user.id);
      }
      const body = { ...form, user_id: user.id };
      body.label = toDbLabel(form.label);
      if (form.id) {
        const { error } = await supabase.from("addresses").update(body).eq("id", form.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("addresses").insert(body);
        if (error) throw error;
      }
      qc.invalidateQueries({ queryKey: ["addresses", user.id] });
    });
    registerSyncHandler("address:delete", async (payload) => {
      const { id } = payload as { id: string };
      const { error } = await supabase.from("addresses").delete().eq("id", id);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["addresses", user.id] });
    });
    registerSyncHandler("address:default", async (payload) => {
      const { id } = payload as { id: string };
      await supabase.from("addresses").update({ is_default: false }).eq("user_id", user.id);
      const { error } = await supabase.from("addresses").update({ is_default: true }).eq("id", id);
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["addresses", user.id] });
    });
  }, [qc, user.id]);

  const { data: addresses = [], isLoading } = useQuery({
    queryKey: ["addresses", user.id],
    // Offline-safe: seed with the last-known cached list so returning users
    // see their addresses even on a spotty connection.
    placeholderData: () => readCachedAddresses(),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("addresses")
        .select("*")
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Address[];
    },
  });

  // Mirror successful loads into localStorage for the offline seed above.
  useEffect(() => {
    if (addresses && addresses.length >= 0) writeCachedAddresses(addresses);
  }, [addresses]);

  const save = useMutation({
    mutationFn: async (form: FormState) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await enqueueMutation("address:save", form);
        return "queued" as const;
      }
      // If marking default, clear others
      if (form.is_default) {
        await supabase.from("addresses").update({ is_default: false }).eq("user_id", user.id);
      }
      const payload = { ...form, user_id: user.id };
      payload.label = toDbLabel(form.label);
      if (form.id) {
        const { error } = await supabase.from("addresses").update(payload).eq("id", form.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("addresses").insert(payload);
        if (error) throw error;
      }
      return "saved" as const;
    },
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ["addresses", user.id] });
      setEditing(null);
      toast.success(
        result === "queued" ? "Address queued — will save when back online" : "Address saved",
      );
    },
    onError: async (e: Error, form) => {
      if (isOfflineError(e)) {
        // Network flake — queue for retry rather than losing user input.
        await enqueueMutation("address:save", form);
        setEditing(null);
        toast.success("Address queued — will save when back online");
        return;
      }
      toast.error(e.message || "Could not save address");
    },
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await enqueueMutation("address:delete", { id });
        return;
      }
      const { error } = await supabase.from("addresses").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["addresses", user.id] });
      toast.success("Address removed");
    },
    onError: async (e: Error, id) => {
      if (isOfflineError(e)) {
        await enqueueMutation("address:delete", { id });
        toast.success("Removal queued — will apply when back online");
        return;
      }
      toast.error(e.message || "Could not remove address");
    },
  });

  const makeDefault = useMutation({
    mutationFn: async (id: string) => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await enqueueMutation("address:default", { id });
        return;
      }
      await supabase.from("addresses").update({ is_default: false }).eq("user_id", user.id);
      const { error } = await supabase.from("addresses").update({ is_default: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["addresses", user.id] }),
    onError: async (e: Error, id) => {
      if (isOfflineError(e)) {
        await enqueueMutation("address:default", { id });
        toast.success("Will set as default when back online");
        return;
      }
      toast.error(e.message || "Could not set default address");
    },
  });

  return (
    <div className="min-h-screen bg-background">
      <div className="ambient-depth" aria-hidden />
      <Header />
      <main className="mx-auto max-w-5xl px-4 sm:px-6 py-8 md:py-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <Link
              to="/account"
              className="text-xs font-semibold uppercase tracking-[0.2em] text-primary hover:underline"
            >
              ← Account
            </Link>
            <h1 className="mt-1 font-serif text-4xl md:text-5xl font-normal tracking-[-0.02em] text-foreground">
              Address book
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Save homes, offices and drop points for one-tap checkout.
            </p>
          </div>
          <button
            onClick={() => setEditing({ ...EMPTY, is_default: addresses.length === 0 })}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:-translate-y-0.5 transition-transform"
          >
            <Plus className="size-4" /> New address
          </button>
        </div>

        {isLoading ? (
          <div className="grid place-items-center rounded-3xl border border-border/60 bg-card p-16 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : addresses.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-card p-12 text-center">
            <MapPin className="mx-auto size-8 text-primary" />
            <p className="mt-3 font-serif text-2xl text-foreground">No addresses yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add your first delivery address to speed up checkout.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {addresses.map((a) => (
              <article
                key={a.id}
                className="group relative rounded-3xl border border-border/60 bg-card p-6 card-lift"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary">
                      {a.label?.toLowerCase() === "work" ? (
                        <Briefcase className="size-4" />
                      ) : (
                        <Home className="size-4" />
                      )}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {prettyLabel(a.label)}
                      </p>
                      <p className="text-xs text-muted-foreground">{a.recipient_name}</p>
                    </div>
                  </div>
                  {a.is_default && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary">
                      <Star className="size-3 fill-primary" /> Default
                    </span>
                  )}
                </div>
                <p className="mt-4 text-sm text-foreground leading-relaxed">
                  {a.line1}
                  {a.line2 ? `, ${a.line2}` : ""}
                  <br />
                  {a.city}, {a.state} {a.pincode}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{a.phone}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={() =>
                      setEditing({
                        ...a,
                        line2: a.line2 ?? "",
                        landmark: a.landmark ?? "",
                        instructions: a.instructions ?? "",
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                  >
                    <Pencil className="size-3" /> Edit
                  </button>
                  {!a.is_default && (
                    <button
                      onClick={() => makeDefault.mutate(a.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                    >
                      <Star className="size-3" /> Set default
                    </button>
                  )}
                  <button
                    onClick={() => confirm("Delete this address?") && del.mutate(a.id)}
                    className="ml-auto inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-background px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="size-3" /> Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
      <Footer />

      {editing && (
        <AddressDialog
          value={editing}
          onChange={setEditing}
          onClose={() => setEditing(null)}
          onSave={() => save.mutate(editing)}
          saving={save.isPending}
        />
      )}
    </div>
  );
}

function AddressDialog({
  value,
  onChange,
  onClose,
  onSave,
  saving,
}: {
  value: FormState;
  onChange: (v: FormState) => void;
  onClose: () => void;
  onSave: () => void;
  saving: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const titleId = useId();
  const errorSummaryId = useId();
  const phoneRef = useRef<HTMLInputElement | null>(null);
  const pincodeRef = useRef<HTMLInputElement | null>(null);
  const line1Ref = useRef<HTMLInputElement | null>(null);
  const cityRef = useRef<HTMLInputElement | null>(null);
  useScrollLock(true);
  useFocusTrap(containerRef, true, onClose);

  const phoneValid = /^\d{10}$/.test(value.phone);
  const pincodeValid = /^\d{6}$/.test(value.pincode);
  const nameValid = value.recipient_name.trim().length >= 2;
  const line1Valid = value.line1.trim().length >= 3;
  const cityValid = value.city.trim().length >= 2;
  const formValid = phoneValid && pincodeValid && nameValid && line1Valid && cityValid;

  const errorMessages: string[] = [];
  if (value.recipient_name.length > 0 && !nameValid)
    errorMessages.push("Recipient name is required.");
  if (value.phone.length > 0 && !phoneValid) errorMessages.push("Phone must be 10 digits.");
  if (value.line1.length > 0 && !line1Valid) errorMessages.push("Address line 1 is required.");
  if (value.city.length > 0 && !cityValid) errorMessages.push("City is required.");
  if (value.pincode.length > 0 && !pincodeValid) errorMessages.push("Pincode must be 6 digits.");

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-end sm:place-items-center bg-black/60 p-0 sm:p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-3xl border border-border/60 bg-card shadow-2xl"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border/60 bg-card/95 backdrop-blur px-6 py-4">
          <h2 id={titleId} className="font-serif text-2xl text-foreground">
            {value.id ? "Edit address" : "New address"}
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="grid min-h-11 min-w-11 place-items-center rounded-full hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (formValid) onSave();
          }}
          className="space-y-5 p-6"
        >
          {/* Screen-reader summary of validation errors. Polite live region so
              typing doesn't spam AT, but errors are announced as they change. */}
          <div id={errorSummaryId} aria-live="polite" aria-atomic="true" className="sr-only">
            {errorMessages.length > 0
              ? `Please fix ${errorMessages.length} error${errorMessages.length > 1 ? "s" : ""}: ${errorMessages.join(" ")}`
              : ""}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {(["Home", "Work", "Other"] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => onChange({ ...value, label: l })}
                className={`rounded-2xl border px-4 py-3 text-sm font-semibold transition-colors ${
                  (value.label ?? "").toLowerCase() === l.toLowerCase()
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-foreground hover:bg-muted"
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <AddressAutocomplete
              placeholder="Search building, colony, or street"
              onPick={(pick: AddressPick) => {
                onChange({
                  ...value,
                  line1: pick.line1 ?? value.line1,
                  city: pick.city ?? value.city,
                  state: pick.state ?? value.state,
                  pincode: pick.pincode ?? value.pincode,
                  latitude: pick.lat ?? value.latitude,
                  longitude: pick.lng ?? value.longitude,
                });
              }}
            />
            <AddressMapPicker
              lat={value.latitude}
              lng={value.longitude}
              onChange={(pick) => {
                onChange({
                  ...value,
                  latitude: pick.lat,
                  longitude: pick.lng,
                  line1: pick.line1 ?? value.line1,
                  city: pick.city ?? value.city,
                  state: pick.state ?? value.state,
                  pincode: pick.pincode ?? value.pincode,
                });
              }}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Recipient name"
              value={value.recipient_name}
              onChange={(v) => onChange({ ...value, recipient_name: v })}
              required
              autoComplete="name"
              error={
                value.recipient_name.length > 0 && !nameValid ? "Enter a valid name" : undefined
              }
            />
            <Field
              label="Phone"
              value={value.phone}
              onChange={(v) => {
                const digits = v.replace(/\D/g, "").slice(0, 10);
                onChange({ ...value, phone: digits });
                if (digits.length === 10) pincodeRef.current?.focus();
              }}
              inputRef={phoneRef}
              required
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              maxLength={10}
              pattern="\d{10}"
              placeholder="10-digit mobile"
              error={value.phone.length > 0 && !phoneValid ? "Enter a 10-digit number" : undefined}
            />
          </div>
          <Field
            label="Address line 1"
            value={value.line1}
            onChange={(v) => onChange({ ...value, line1: v })}
            inputRef={line1Ref}
            required
            autoComplete="address-line1"
            error={value.line1.length > 0 && !line1Valid ? "Add house / street" : undefined}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Apartment / floor"
              value={value.line2 || ""}
              onChange={(v) => onChange({ ...value, line2: v })}
              autoComplete="address-line2"
            />
            <Field
              label="Landmark"
              value={value.landmark || ""}
              onChange={(v) => onChange({ ...value, landmark: v })}
              autoComplete="off"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field
              label="City"
              value={value.city}
              onChange={(v) => onChange({ ...value, city: v })}
              required
              autoComplete="address-level2"
              inputRef={cityRef}
            />
            <Field
              label="State"
              value={value.state}
              onChange={(v) => onChange({ ...value, state: v })}
              required
              autoComplete="address-level1"
            />
            <Field
              label="Pincode"
              value={value.pincode}
              onChange={(v) => onChange({ ...value, pincode: v.replace(/\D/g, "").slice(0, 6) })}
              inputRef={pincodeRef}
              required
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={6}
              pattern="\d{6}"
              error={value.pincode.length > 0 && !pincodeValid ? "6 digits" : undefined}
            />
          </div>
          <Field
            label="Delivery instructions"
            value={value.instructions || ""}
            onChange={(v) => onChange({ ...value, instructions: v })}
            autoComplete="off"
          />

          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={value.is_default}
              onChange={(e) => onChange({ ...value, is_default: e.target.checked })}
              className="size-4 rounded border-border text-primary"
            />
            Set as default delivery address
          </label>

          <div className="sticky bottom-0 -mx-6 -mb-6 flex justify-end gap-2 border-t border-border/60 bg-card/95 px-6 py-4 backdrop-blur">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-muted"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !formValid}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground hover:-translate-y-0.5 transition-transform disabled:opacity-60"
            >
              {saving && <Loader2 className="size-4 animate-spin" />}
              Save address
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  required,
  type = "text",
  inputMode,
  autoComplete,
  maxLength,
  pattern,
  placeholder,
  error,
  inputRef,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  type?: string;
  inputMode?: "text" | "numeric" | "tel" | "email" | "search" | "url" | "decimal";
  autoComplete?: string;
  maxLength?: number;
  pattern?: string;
  placeholder?: string;
  error?: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        maxLength={maxLength}
        pattern={pattern}
        placeholder={placeholder}
        aria-invalid={!!error || undefined}
        aria-describedby={error ? `${label}-error` : undefined}
        className={`mt-1 min-h-11 w-full rounded-xl border bg-background px-3.5 py-2.5 text-base text-foreground focus:outline-none focus:ring-2 sm:text-sm ${
          error
            ? "border-destructive focus:border-destructive focus:ring-destructive/30"
            : "border-border focus:border-primary focus:ring-primary/30"
        }`}
      />
      {error ? (
        <span id={`${label}-error`} className="mt-1 block text-xs font-medium text-destructive">
          {error}
        </span>
      ) : null}
    </label>
  );
}
