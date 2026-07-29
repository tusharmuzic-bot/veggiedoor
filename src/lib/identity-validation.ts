/** Shared validation + styling for the profile identity form. */

export const inputClass =
  "w-full rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40";

export type IdentityErrors = Partial<Record<"displayName" | "phone" | "dob" | "bio", string>>;

export function validateIdentity(v: {
  displayName: string;
  phone: string;
  dob: string;
  bio: string;
}): IdentityErrors {
  const errors: IdentityErrors = {};
  const name = v.displayName.trim();
  if (name.length > 0 && name.length < 2) errors.displayName = "Use at least 2 characters.";
  if (name.length > 80) errors.displayName = "Keep it under 80 characters.";

  const phone = v.phone.trim();
  if (phone && !/^\+?[0-9][0-9\s-]{6,19}$/.test(phone)) {
    errors.phone = "Enter a valid phone number (7-20 digits, optional +).";
  }

  if (v.dob) {
    const d = new Date(v.dob);
    if (Number.isNaN(d.getTime())) errors.dob = "Enter a valid date.";
    else if (d.getTime() > Date.now()) errors.dob = "Date of birth cannot be in the future.";
    else if (d.getFullYear() < 1900) errors.dob = "Enter a realistic date of birth.";
  }

  if (v.bio.length > 500) errors.bio = "Bio must be 500 characters or fewer.";
  return errors;
}
