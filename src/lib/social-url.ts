// Normalizes CMS-entered contact + social values into safe, absolute links.
// Admins type things like "veggiedoor", "@veggiedoor", "www.x.com/veggiedoor"
// or a full URL — without a protocol the browser treats it as a relative path
// (veggiedoor.com/www.x.com/...), so the link never opens.

export type SocialPlatform =
  | "instagram"
  | "facebook"
  | "twitter"
  | "youtube"
  | "linkedin"
  | "threads"
  | "pinterest"
  | "telegram"
  | "snapchat";

const BASE: Record<SocialPlatform, string> = {
  instagram: "https://instagram.com/",
  facebook: "https://facebook.com/",
  twitter: "https://x.com/",
  youtube: "https://youtube.com/@",
  linkedin: "https://linkedin.com/in/",
  threads: "https://threads.net/@",
  pinterest: "https://pinterest.com/",
  telegram: "https://t.me/",
  snapchat: "https://snapchat.com/add/",
};

/** Turn a CMS social value into an absolute https URL (or null when empty). */
export function socialUrl(platform: SocialPlatform, raw?: string | null): string | null {
  const value = (raw ?? "").trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  // Domain-looking value missing the protocol: "www.x.com/veggiedoor"
  if (/^(www\.)?[a-z0-9-]+\.[a-z]{2,}(\/|$)/i.test(value))
    return `https://${value.replace(/^\/+/, "")}`;
  // Bare handle: "@veggiedoor" or "veggiedoor"
  return BASE[platform] + value.replace(/^@+/, "").replace(/^\/+/, "");
}

/** tel: href from any formatting of a phone number. */
export function telHref(phone?: string | null): string | null {
  const value = (phone ?? "").trim();
  if (!value) return null;
  const digits = value.replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : null;
}

/** wa.me link from a phone number (assumes India country code when omitted). */
export function whatsappHref(phone?: string | null, defaultCc = "91"): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits.length <= 10 ? defaultCc + digits : digits}`;
}
