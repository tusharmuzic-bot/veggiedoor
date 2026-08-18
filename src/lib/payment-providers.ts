/**
 * Shared (client-safe) registry of payment providers the CMS can configure.
 * Adding a new gateway = adding an entry here; the admin UI and the server
 * credential store are both driven from this list.
 */
export type PaymentMode = "test" | "live";

export type ProviderField = {
  key: string;
  label: string;
  secret: boolean;
  required?: boolean;
  placeholder?: string;
  hint?: string;
};

export type ProviderSpec = {
  id: string;
  name: string;
  /** true = this gateway is wired into checkout today. */
  live: boolean;
  description: string;
  fields: ProviderField[];
};

export const PAYMENT_PROVIDERS: ProviderSpec[] = [
  {
    id: "razorpay",
    name: "Razorpay",
    live: true,
    description: "Currently powers checkout, refunds and webhook settlement.",
    fields: [
      {
        key: "key_id",
        label: "Key ID",
        secret: false,
        required: true,
        placeholder: "rzp_live_…",
        hint: "Must start with rzp_test_ or rzp_live_",
      },
      { key: "key_secret", label: "Key secret", secret: true, required: true },
      {
        key: "webhook_secret",
        label: "Webhook secret",
        secret: true,
        required: true,
        hint: "Verifies the HMAC on every delivery",
      },
    ],
  },
  {
    id: "phonepe",
    name: "PhonePe",
    live: false,
    description: "PhonePe PG credentials. Stored securely, ready to activate.",
    fields: [
      { key: "merchant_id", label: "Merchant ID", secret: false, required: true },
      { key: "salt_key", label: "Salt key", secret: true, required: true },
      { key: "salt_index", label: "Salt index", secret: false, placeholder: "1" },
      {
        key: "environment",
        label: "Environment",
        secret: false,
        placeholder: "sandbox or production",
      },
    ],
  },
  {
    id: "instamojo",
    name: "Instamojo",
    live: false,
    description: "Instamojo API credentials for payment requests.",
    fields: [
      { key: "api_key", label: "API key", secret: false, required: true },
      { key: "auth_token", label: "Auth token", secret: true, required: true },
      {
        key: "private_salt",
        label: "Private salt",
        secret: true,
        hint: "Used to verify webhook MACs",
      },
    ],
  },
  {
    id: "cashfree",
    name: "Cashfree",
    live: false,
    description: "Cashfree Payments app credentials.",
    fields: [
      { key: "app_id", label: "App ID", secret: false, required: true },
      { key: "secret_key", label: "Secret key", secret: true, required: true },
      { key: "webhook_secret", label: "Webhook secret", secret: true },
    ],
  },
  {
    id: "stripe",
    name: "Stripe",
    live: false,
    description: "Stripe keys for international cards.",
    fields: [
      { key: "publishable_key", label: "Publishable key", secret: false, placeholder: "pk_live_…" },
      {
        key: "secret_key",
        label: "Secret key",
        secret: true,
        required: true,
        placeholder: "sk_live_…",
      },
      {
        key: "webhook_secret",
        label: "Webhook signing secret",
        secret: true,
        placeholder: "whsec_…",
      },
    ],
  },
  {
    id: "razorpay_payouts",
    name: "Razorpay Payouts",
    live: true,
    description: "Powers real-time rider withdrawals and payouts.",
    fields: [
      {
        key: "key_id",
        label: "Key ID",
        secret: false,
        required: true,
        placeholder: "rzp_live_…",
      },
      { key: "key_secret", label: "Key secret", secret: true, required: true },
      {
        key: "webhook_secret",
        label: "Webhook secret",
        secret: true,
        required: true,
        hint: "Verifies the HMAC on payout webhooks",
      },
      {
        key: "account_number",
        label: "Payout Account Number",
        secret: false,
        required: true,
        hint: "The RazorpayX account number from your dashboard",
      },
    ],
  },
];


export function getProviderSpec(id: string): ProviderSpec | undefined {
  return PAYMENT_PROVIDERS.find((p) => p.id === id);
}

export type ProviderFieldStatus = {
  key: string;
  configured: boolean;
  masked: string | null;
  source: "cms" | "env" | "none";
};
export type ProviderStatus = {
  id: string;
  configured: boolean;
  active: boolean;
  /** Which credential set (test/live) this provider currently uses. */
  mode: PaymentMode;
  /** Whether each mode has all required fields saved. */
  modeConfigured: Record<PaymentMode, boolean>;
  fields: ProviderFieldStatus[];
};
export type PaymentProvidersStatus = { active: string; providers: ProviderStatus[] };
