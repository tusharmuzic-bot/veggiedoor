import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Loader2, Save, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { AccountShell, GlassPanel, SectionHeading } from "@/components/veggie/AccountShell";

export const Route = createFileRoute("/_authenticated/account/profile")({
  component: ProfilePage,
  head: () => ({ meta: [{ title: "My profile · VeggieDoor" }, { name: "robots", content: "noindex" }] }),
});

function ProfilePage() {
  const { user } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState("");
  const [defaultAddressId, setDefaultAddressId] = useState("");
  const [bio, setBio] = useState("");
  const [addresses, setAddresses] = useState<Array<{ id: string; label: string | null; line1: string | null }>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    (async () => {
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      const p = (data ?? {}) as Record<string, unknown>;
      setDisplayName((p.display_name as string) ?? user.user_metadata?.display_name ?? "");
      setPhone((p.phone as string) ?? user.phone ?? "");
      setAvatarUrl((p.avatar_url as string) ?? (user.user_metadata?.avatar_url as string) ?? null);
      setDob((p.date_of_birth as string) ?? "");
      setGender((p.gender as string) ?? "");
      setPreferredLanguage((p.preferred_language as string) ?? "");
      setDefaultAddressId((p.default_address_id as string) ?? "");
      setBio((p.bio as string) ?? "");
      const { data: addr } = await supabase
        .from("addresses")
        .select("id, label, line1")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      setAddresses((addr ?? []) as Array<{ id: string; label: string | null; line1: string | null }>);
      setLoading(false);
    })();
  }, [user]);

  async function onPickAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    try {
      const path = `${user.id}/${Date.now()}-${file.name}`;
      const { error: upErr } = await supabase.storage.from("cms-media").upload(path, file, { upsert: true });
      if (upErr) throw upErr;
      const { data } = supabase.storage.from("cms-media").getPublicUrl(path);
      setAvatarUrl(data.publicUrl);
      await supabase.from("profiles").update({ avatar_url: data.publicUrl } as never).eq("id", user.id);
      await supabase.from("security_events").insert({
        user_id: user.id, kind: "profile_avatar_updated",
        user_agent: navigator.userAgent, metadata: { url: data.publicUrl },
      } as never);
      toast.success("Photo updated");
    } catch (err) {
      toast.error("Upload failed", { description: (err as Error).message });
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    if (!user) return;
    if (bio.length > 500) { toast.error("Bio must be 500 characters or fewer"); return; }
    setSaving(true);
    try {
      const { data: before } = await supabase
        .from("profiles").select("display_name, phone")
        .eq("id", user.id).maybeSingle();
      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: displayName || null,
          phone: phone || null,
          avatar_url: avatarUrl,
          date_of_birth: dob || null,
          gender: gender || null,
          preferred_language: preferredLanguage || null,
          default_address_id: defaultAddressId || null,
          bio: bio || null,
        } as never)
        .eq("id", user.id);
      if (error) throw error;
      await supabase.auth.updateUser({ data: { display_name: displayName, avatar_url: avatarUrl } });
      const b = (before ?? {}) as { display_name?: string | null; phone?: string | null };
      const changed: Record<string, { before: string | null; after: string | null }> = {};
      if ((b.display_name ?? null) !== (displayName || null)) changed.display_name = { before: b.display_name ?? null, after: displayName || null };
      if ((b.phone ?? null) !== (phone || null)) changed.phone = { before: b.phone ?? null, after: phone || null };
      if (Object.keys(changed).length) {
        await supabase.from("security_events").insert({
          user_id: user.id, kind: "profile_updated",
          user_agent: navigator.userAgent, metadata: { changes: changed },
        } as never);
      }
      toast.success("Profile saved");
    } catch (err) {
      toast.error("Save failed", { description: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <AccountShell title="My profile"><div className="grid place-items-center py-20"><Loader2 className="size-6 animate-spin text-primary" /></div></AccountShell>;
  }

  return (
    <AccountShell title="My profile" description="Update your public identity and contact details.">
      <GlassPanel>
        <SectionHeading title="Personal information" />
        <div className="flex flex-col sm:flex-row gap-6">
          <div className="flex flex-col items-center gap-3">
            <div className="grid size-28 place-items-center rounded-full bg-primary/10 text-primary overflow-hidden ring-2 ring-primary/20">
              {avatarUrl ? (
                <img src={avatarUrl} alt={displayName ? `${displayName} profile photo` : "Profile photo"} className="size-28 object-cover" />
              ) : (
                <span className="text-3xl font-bold">{(displayName || user?.email || "V").charAt(0).toUpperCase()}</span>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickAvatar} />
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card px-3 py-1.5 text-xs font-semibold hover:bg-muted disabled:opacity-60"
            >
              {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
              {uploading ? "Uploading…" : "Change photo"}
            </button>
          </div>
          <div className="grid flex-1 gap-4 sm:grid-cols-2">
            <Field label="Display name"><input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className={inp} maxLength={80} /></Field>
            <Field label="Email"><input value={user?.email ?? ""} readOnly disabled className={`${inp} opacity-70`} /></Field>
            <Field label="Phone"><input value={phone} onChange={(e) => setPhone(e.target.value)} className={inp} placeholder="+91…" maxLength={20} /></Field>
            <Field label="Date of birth"><input type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={inp} /></Field>
            <Field label="Gender">
              <select value={gender} onChange={(e) => setGender(e.target.value)} className={inp}>
                <option value="">Prefer not to say</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="nonbinary">Non-binary</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </Field>
            <Field label="Preferred language">
              <select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)} className={inp}>
                <option value="">System default</option>
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="ur">اردو (Urdu)</option>
              </select>
            </Field>
            <Field label="Default address" full>
              <select value={defaultAddressId} onChange={(e) => setDefaultAddressId(e.target.value)} className={inp}>
                <option value="">None selected</option>
                {addresses.map((a) => (
                  <option key={a.id} value={a.id}>{[a.label, a.line1].filter(Boolean).join(" · ") || a.id.slice(0, 8)}</option>
                ))}
              </select>
            </Field>
            <Field label={`Bio (${bio.length}/500)`} full>
              <textarea value={bio} onChange={(e) => setBio(e.target.value.slice(0, 500))} rows={3} className={inp} placeholder="Say a bit about yourself (optional)" />
            </Field>
          </div>
        </div>
        <div className="mt-6 flex justify-end">
          <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            Save changes
          </button>
        </div>
      </GlassPanel>
    </AccountShell>
  );
}

const inp = "w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40";
function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <label className={`flex flex-col gap-1.5 ${full ? "sm:col-span-2" : ""}`}>
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}