import { useEffect, useRef, useState } from "react";
import { Loader2, Save, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { inputClass, validateIdentity, type IdentityErrors } from "@/lib/identity-validation";

/**
 * Shared identity + contact editor used by both `/account/profile` and the
 * "Identity & contact" section of `/account/settings`, so the two surfaces can
 * never drift apart. Reads and writes `public.profiles` for the signed-in user
 * and mirrors display name / avatar into auth user metadata.
 */

function Field({
  label,
  children,
  full,
  error,
}: {
  label: string;
  children: React.ReactNode;
  full?: boolean;
  error?: string;
}) {
  return (
    <label className={`flex flex-col gap-1.5 ${full ? "sm:col-span-2" : ""}`}>
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      {children}
      {error ? <span className="text-xs font-medium text-destructive">{error}</span> : null}
    </label>
  );
}

export function ProfileIdentityForm({ compact = false }: { compact?: boolean }) {
  const { user } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("");
  const [defaultAddressId, setDefaultAddressId] = useState("");
  const [bio, setBio] = useState("");
  const [addresses, setAddresses] = useState<
    Array<{ id: string; label: string | null; line1: string | null }>
  >([]);
  const [errors, setErrors] = useState<IdentityErrors>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      if (cancelled) return;
      const p = (data ?? {}) as Record<string, unknown>;
      setDisplayName((p.display_name as string) ?? user.user_metadata?.display_name ?? "");
      setPhone((p.phone as string) ?? user.phone ?? "");
      setAvatarUrl((p.avatar_url as string) ?? (user.user_metadata?.avatar_url as string) ?? null);
      setDob((p.date_of_birth as string) ?? "");
      setGender((p.gender as string) ?? "");
      setPreferredLanguage((p.preferred_language as string) ?? "");
      setDefaultAddressId((p.default_address_id as string) ?? "");
      setBio((p.bio as string) ?? "");
      if (!compact) {
        const { data: addr } = await supabase
          .from("addresses")
          .select("id, label, line1")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false });
        if (!cancelled)
          setAddresses(
            (addr ?? []) as Array<{ id: string; label: string | null; line1: string | null }>,
          );
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user, compact]);

  async function onPickAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    setActionError(null);
    try {
      // Storage RLS only allows customers to write under avatars/<uid>/…
      const path = `avatars/${user.id}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, "-")}`;
      const { error: upErr } = await supabase.storage
        .from("cms-media")
        .upload(path, file, { upsert: true });
      if (upErr) throw upErr;
      const { data } = supabase.storage.from("cms-media").getPublicUrl(path);
      // Bucket is private: render through a signed URL, persist the canonical
      // public URL so it keeps working if the bucket is made public later.
      try {
        const { resolveSignedUrl } = await import("@/lib/storage-url");
        setAvatarUrl(await resolveSignedUrl("cms-media", path));
      } catch {
        setAvatarUrl(data.publicUrl);
      }
      const { error: profErr } = await supabase
        .from("profiles")
        .update({ avatar_url: data.publicUrl } as never)
        .eq("id", user.id);
      if (profErr) throw profErr;
      await supabase.from("security_events").insert({
        user_id: user.id,
        kind: "profile_avatar_updated",
        user_agent: navigator.userAgent,
        metadata: { url: data.publicUrl },
      } as never);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Photo upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    if (!user) return;
    const found = validateIdentity({ displayName, phone, dob, bio });
    setErrors(found);
    if (Object.keys(found).length) {
      return;
    }
    setSaving(true);
    setActionError(null);
    try {
      const { data: before } = await supabase
        .from("profiles")
        .select("display_name, phone")
        .eq("id", user.id)
        .maybeSingle();
      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: displayName.trim() || null,
          phone: phone.trim() || null,
          avatar_url: avatarUrl,
          date_of_birth: dob || null,
          gender: gender || null,
          preferred_language: preferredLanguage || null,
          ...(compact ? {} : { default_address_id: defaultAddressId || null }),
          bio: bio || null,
        } as never)
        .eq("id", user.id);
      if (error) throw error;
      await supabase.auth.updateUser({
        data: { display_name: displayName.trim(), avatar_url: avatarUrl },
      });
      const b = (before ?? {}) as { display_name?: string | null; phone?: string | null };
      const changed: Record<string, { before: string | null; after: string | null }> = {};
      if ((b.display_name ?? null) !== (displayName.trim() || null))
        changed.display_name = {
          before: b.display_name ?? null,
          after: displayName.trim() || null,
        };
      if ((b.phone ?? null) !== (phone.trim() || null))
        changed.phone = { before: b.phone ?? null, after: phone.trim() || null };
      if (Object.keys(changed).length) {
        await supabase.from("security_events").insert({
          user_id: user.id,
          kind: "profile_updated",
          user_agent: navigator.userAgent,
          metadata: { changes: changed },
        } as never);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Profile changes could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="grid place-items-center py-16" role="status" aria-label="Loading profile">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div data-testid="identity-form">
      <div className="flex flex-col sm:flex-row gap-6">
        <div className="flex flex-col items-center gap-3">
          <div className="grid size-28 place-items-center rounded-full bg-primary/10 text-primary overflow-hidden ring-2 ring-primary/20">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName ? `${displayName} profile photo` : "Profile photo"}
                className="size-28 object-cover"
                onError={async () => {
                  // Private-bucket public URL 400s — fall back to a signed URL.
                  const { parseStorageUrl, resolveSignedUrl } = await import("@/lib/storage-url");
                  const parsed = avatarUrl ? parseStorageUrl(avatarUrl) : null;
                  if (!parsed) return;
                  try {
                    setAvatarUrl(await resolveSignedUrl(parsed.bucket, parsed.path));
                  } catch {
                    setAvatarUrl(null);
                  }
                }}
              />
            ) : (
              <span className="text-3xl font-bold">
                {(displayName || user?.email || "V").charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onPickAvatar}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card px-3 py-1.5 text-xs font-semibold hover:bg-muted disabled:opacity-60"
          >
            {uploading ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Upload className="size-3.5" />
            )}
            {uploading ? "Uploading…" : "Change photo"}
          </button>
        </div>
        <div className="grid flex-1 gap-4 sm:grid-cols-2">
          <Field label="Display name" error={errors.displayName}>
            <input
              aria-label="Display name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className={inputClass}
              maxLength={80}
            />
          </Field>
          <Field label="Email">
            <input
              aria-label="Email"
              value={user?.email ?? ""}
              readOnly
              disabled
              className={`${inputClass} opacity-70`}
            />
          </Field>
          <Field label="Phone" error={errors.phone}>
            <input
              aria-label="Phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputClass}
              placeholder="+91…"
              maxLength={20}
            />
          </Field>
          <Field label="Date of birth" error={errors.dob}>
            <input
              aria-label="Date of birth"
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Gender">
            <select
              aria-label="Gender"
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className={inputClass}
            >
              <option value="">Prefer not to say</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="nonbinary">Non-binary</option>
              <option value="other">Other</option>
              <option value="prefer_not_to_say">Prefer not to say</option>
            </select>
          </Field>
          <Field label="Preferred language">
            <select
              aria-label="Preferred language"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className={inputClass}
            >
              <option value="">System default</option>
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="ur">اردو (Urdu)</option>
            </select>
          </Field>
          {!compact && (
            <Field label="Default address" full>
              <select
                aria-label="Default address"
                value={defaultAddressId}
                onChange={(e) => setDefaultAddressId(e.target.value)}
                className={inputClass}
              >
                <option value="">None selected</option>
                {addresses.map((a) => (
                  <option key={a.id} value={a.id}>
                    {[a.label, a.line1].filter(Boolean).join(" · ") || a.id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label={`Bio (${bio.length}/500)`} full error={errors.bio}>
            <textarea
              aria-label="Bio"
              value={bio}
              onChange={(e) => setBio(e.target.value.slice(0, 500))}
              rows={3}
              className={inputClass}
              placeholder="Say a bit about yourself (optional)"
            />
          </Field>
        </div>
      </div>
      <div className="mt-6 flex justify-end">
        <button
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          Save changes
        </button>
      </div>
      {actionError ? (
        <p className="mt-3 text-sm font-medium text-destructive" role="alert">
          {actionError}
        </p>
      ) : null}
    </div>
  );
}
