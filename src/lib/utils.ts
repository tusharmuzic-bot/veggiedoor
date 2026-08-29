import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Money typing guards for checkout logic.
 *
 * Historically a raw `number` could be handed to a field typed `string`
 * (order ids, formatted amounts, metadata blobs) which produced
 * `TS2322: Type 'number' is not assignable to type 'string'`. These helpers
 * make the number -> string conversion explicit and impossible to skip:
 * `Rupees` / `Paise` are branded numbers, and the only way to reach a string
 * is through `formatINR` / `amountToString`.
 */
declare const rupeesBrand: unique symbol;
declare const paiseBrand: unique symbol;

export type Rupees = number & { readonly [rupeesBrand]: true };
export type Paise = number & { readonly [paiseBrand]: true };

/** Narrow an untrusted numeric value into a whole-rupee amount. */
export function rupees(value: number): Rupees {
  if (!Number.isFinite(value)) throw new TypeError("Amount must be a finite number");
  return (Math.round(value * 100) / 100) as Rupees;
}

/** Convert rupees into integer paise (the unit the gateway charges in). */
export function toPaise(value: Rupees | number): Paise {
  return Math.round(rupees(value as number) * 100) as Paise;
}

export function fromPaise(value: Paise | number): Rupees {
  return rupees(Number(value) / 100);
}

/** The only supported number -> string conversion for amounts. */
export function amountToString(value: Rupees | number): string {
  return rupees(value as number).toFixed(2);
}

/** Display helper: "₹1,234" (or "₹1,234.50" when there are paise). */
export function formatINR(value: Rupees | number): string {
  const amount = rupees(value as number);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
