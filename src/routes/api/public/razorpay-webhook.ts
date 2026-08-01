import { createFileRoute } from "@tanstack/react-router";
import { createHmac, timingSafeEqual } from "crypto";
import { handleRazorpayDelivery } from "@/lib/razorpay-webhook.server";

/**
 * Authoritative Razorpay webhook receiver. Razorpay signs the raw request
 * body with the webhook secret configured in its dashboard; we verify that
 * HMAC before trusting anything, then settle the matching order.
 *
 * Every delivery is logged to `webhook_deliveries` and visible in
 * Admin → Webhook Status, where failures can be retried.
 *
 * Configure in Razorpay → Settings → Webhooks with events:
 *   payment.captured, payment.authorized, payment.failed, refund.processed
 */
async function verify(rawBody: string, signature: string | null): Promise<boolean> {
  const { getRazorpayWebhookSecret } = await import("@/lib/razorpay-credentials.server");
  const secret = await getRazorpayWebhookSecret();
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export const Route = createFileRoute("/api/public/razorpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const raw = await request.text();
        const signatureValid = await verify(raw, request.headers.get("x-razorpay-signature"));
        const eventId = request.headers.get("x-razorpay-event-id");
        const { httpStatus, body } = await handleRazorpayDelivery({ raw, eventId, signatureValid });
        return Response.json(body, { status: httpStatus });
      },
    },
  },
});
