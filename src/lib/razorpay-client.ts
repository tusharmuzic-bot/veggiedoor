export type RazorpaySuccess = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type CheckoutOptions = {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name: string;
  description: string;
  prefill?: { name?: string; contact?: string };
  handler: (response: RazorpaySuccess) => void;
  modal: { ondismiss: () => void };
  theme: { color: string };
};

type RazorpayInstance = {
  open: () => void;
  on: (event: string, callback: (error: { error?: { description?: string } }) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: CheckoutOptions) => RazorpayInstance;
  }
}

async function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Could not load Razorpay checkout")),
        { once: true },
      );
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load Razorpay checkout"));
    document.head.appendChild(script);
  });
  if (!window.Razorpay) throw new Error("Razorpay checkout is unavailable");
}

export async function openRazorpayCheckout(
  options: Omit<CheckoutOptions, "handler" | "modal" | "theme">,
): Promise<RazorpaySuccess> {
  await loadRazorpay();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error("Razorpay checkout is unavailable");
  return new Promise<RazorpaySuccess>((resolve, reject) => {
    let finished = false;
    const checkout = new Razorpay({
      ...options,
      handler: (response) => {
        finished = true;
        resolve(response);
      },
      modal: {
        ondismiss: () => {
          if (!finished) reject(new Error("Payment was cancelled"));
        },
      },
      theme: { color: "#16794b" },
    });
    checkout.on("payment.failed", (event) => {
      finished = true;
      reject(new Error(event.error?.description ?? "Razorpay payment failed"));
    });
    checkout.open();
  });
}
