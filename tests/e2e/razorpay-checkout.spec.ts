/**
 * Browser-side E2E for the Razorpay checkout flow.
 *
 * Drives the real checkout wizard with two seams stubbed:
 *   - `window.Razorpay` — the hosted modal is replaced with a stub that
 *     immediately returns a signed success payload, the same shape the real
 *     handler receives.
 *   - the two payment server functions — `createRazorpayOrder` returns a
 *     gateway order, and `confirmOrderPayment` re-verifies the HMAC-SHA256
 *     signature the browser sent (with the same test secret used to sign it)
 *     before answering with a settled, paid order.
 *
 * Everything in between — order row creation, wizard state, the gateway /
 * confirming stages, and the confirmation UI — is the real application.
 *
 * Requires an injected Supabase session (checkout is auth-gated); skips
 * cleanly without one so CI stays green. The deterministic server-side half
 * of the same flow lives in src/lib/__tests__/razorpay-checkout-flow.test.ts.
 */
import { createHmac } from "node:crypto";
import { test, expect, type Page, type BrowserContext } from "@playwright/test";
// Same serializer TanStack Start uses for server-function responses, so the
// stubbed replies deserialize exactly like real ones.
import { toJSONAsync } from "seroval";

const STORAGE_KEY = process.env.LOVABLE_BROWSER_SUPABASE_STORAGE_KEY;
const SESSION_JSON = process.env.LOVABLE_BROWSER_SUPABASE_SESSION_JSON;
const COOKIES_JSON = process.env.LOVABLE_BROWSER_SUPABASE_COOKIES_JSON;
const HAS_SESSION = Boolean(STORAGE_KEY && SESSION_JSON);
const BASE = process.env.E2E_BASE_URL ?? "http://localhost:8080";

const KEY_ID = "rzp_test_e2eKeyId01";
const KEY_SECRET = "e2e_test_key_secret_value";
const GATEWAY_ORDER_ID = "order_E2E0000000001";
const PAYMENT_ID = "pay_E2E0000000001";
const AMOUNT_PAISE = 42850;
const SIGNATURE = createHmac("sha256", KEY_SECRET)
  .update(`${GATEWAY_ORDER_ID}|${PAYMENT_ID}`)
  .digest("hex");

const CART = JSON.stringify({
  state: { items: [{ slug: "alphonso-mango", weightGrams: 500, qty: 2 }] },
  version: 0,
});

const ADDRESS: Record<string, string> = {
  "Full name": "Priya Sharma",
  Phone: "9876543210",
  "PIN code": "560001",
  "Address line": "42 Church Street",
  City: "Bengaluru",
};

/** TanStack Start sends the seroval body of `{ result, error, context }`. */
async function serverFnBody(result: unknown) {
  const json = (await toJSONAsync({ result, error: undefined, context: {} })) as {
    t: unknown;
  };
  return JSON.stringify(json.t ?? json);
}

function decodeServerFn(url: string): { file?: string; export?: string } {
  const id = url.split("/_serverFn/")[1]?.split("?")[0];
  if (!id) return {};
  try {
    return JSON.parse(Buffer.from(id, "base64url").toString("utf8"));
  } catch {
    return {};
  }
}

async function signIn(context: BrowserContext, page: Page) {
  if (COOKIES_JSON) {
    const cookies = JSON.parse(COOKIES_JSON) as Array<Record<string, unknown>>;
    await context.addCookies(cookies.map((c) => ({ ...c, url: BASE })) as never);
  }
  await page.goto("/");
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key as string, value as string),
    [STORAGE_KEY, SESSION_JSON],
  );
}

/** Replace the hosted Razorpay modal with an instantly-succeeding stub. */
async function stubRazorpayModal(page: Page, success: Record<string, string>) {
  await page.addInitScript((payload) => {
    type Opts = {
      handler: (r: Record<string, string>) => void;
      modal?: { ondismiss: () => void };
    };
    const seen: unknown[] = [];
    (window as unknown as { __rzpCalls: unknown[] }).__rzpCalls = seen;
    (window as unknown as { Razorpay: unknown }).Razorpay = class {
      private opts: Opts;
      constructor(opts: Opts) {
        this.opts = opts;
        seen.push(opts);
      }
      on() {}
      open() {
        setTimeout(() => this.opts.handler(payload as Record<string, string>), 50);
      }
    };
  }, success);
}

type Captured = { confirmPayload: Record<string, unknown> | null; signatureValid: boolean };

/** Stub the create-order and confirm server functions at the network edge. */
async function stubPaymentServerFns(page: Page, orderIdRef: { current: string | null }) {
  const captured: Captured = { confirmPayload: null, signatureValid: false };

  await page.route("**/_serverFn/**", async (route) => {
    const request = route.request();
    const { export: exported } = decodeServerFn(request.url());

    if (exported?.startsWith("createRazorpayOrder")) {
      return route.fulfill({
        contentType: "application/json",
        body: await serverFnBody({
          orderId: GATEWAY_ORDER_ID,
          amount: AMOUNT_PAISE,
          currency: "INR",
          keyId: KEY_ID,
        }),
      });
    }

    if (exported?.startsWith("confirmOrderPayment")) {
      const body = JSON.parse(request.postData() ?? "{}") as {
        data?: Record<string, unknown>;
      };
      const data = body.data ?? {};
      captured.confirmPayload = data;
      orderIdRef.current = String(data.orderId ?? "");
      // Verify the signature exactly the way the server does.
      const expected = createHmac("sha256", KEY_SECRET)
        .update(`${data.razorpayOrderId}|${data.razorpayPaymentId}`)
        .digest("hex");
      captured.signatureValid = expected === data.razorpaySignature;
      if (!captured.signatureValid) {
        return route.fulfill({
          status: 500,
          contentType: "application/json",
          body: await serverFnBody(undefined),
        });
      }
      return route.fulfill({
        contentType: "application/json",
        body: await serverFnBody({
          id: data.orderId,
          status: "confirmed",
          payment_status: "paid",
          transaction_id: data.razorpayPaymentId,
        }),
      });
    }

    return route.fallback();
  });

  return captured;
}

async function fillAddressAndAdvanceToPayment(page: Page) {
  for (const [label, value] of Object.entries(ADDRESS)) {
    const field = page.getByText(label, { exact: true }).locator("..").locator("input").first();
    if (await field.isVisible().catch(() => false)) await field.fill(value);
  }
  await page
    .getByRole("button", { name: /continue/i })
    .first()
    .click(); // address → delivery
  await page
    .getByRole("button", { name: /continue/i })
    .first()
    .click(); // delivery → payment
  await expect(page.getByText(/razorpay/i).first()).toBeVisible();
  await page
    .getByRole("button", { name: /continue/i })
    .first()
    .click(); // payment → review
}

test.describe("Razorpay checkout end-to-end", () => {
  test.skip(!HAS_SESSION, "No injected Supabase session — checkout is auth-gated");

  test("create order → signed handshake → verification → confirmed UI", async ({
    page,
    context,
  }) => {
    await signIn(context, page);
    await stubRazorpayModal(page, {
      razorpay_order_id: GATEWAY_ORDER_ID,
      razorpay_payment_id: PAYMENT_ID,
      razorpay_signature: SIGNATURE,
    });
    const orderIdRef: { current: string | null } = { current: null };
    const captured = await stubPaymentServerFns(page, orderIdRef);

    await page.evaluate((cart) => window.localStorage.setItem("veggiedoor:cart", cart), CART);
    await page.goto("/checkout", { waitUntil: "networkidle" });

    await fillAddressAndAdvanceToPayment(page);
    await page
      .getByRole("button", { name: /place order/i })
      .first()
      .click();

    // Confirmation UI must appear once the server reports the order paid.
    await expect(
      page.getByText(/order confirmed|order placed|thank you|payment confirmed/i).first(),
    ).toBeVisible({ timeout: 30_000 });

    // The hosted modal was opened with the gateway order + key from create-order.
    const modalOpts = (await page.evaluate(
      () => (window as unknown as { __rzpCalls: Array<Record<string, unknown>> }).__rzpCalls,
    )) as Array<Record<string, unknown>>;
    expect(modalOpts.length).toBe(1);
    expect(modalOpts[0]).toMatchObject({
      key: KEY_ID,
      order_id: GATEWAY_ORDER_ID,
      amount: AMOUNT_PAISE,
      currency: "INR",
    });

    // The browser forwarded the full signed triple and it verified.
    expect(captured.signatureValid).toBe(true);
    expect(captured.confirmPayload).toMatchObject({
      method: "razorpay",
      razorpayOrderId: GATEWAY_ORDER_ID,
      razorpayPaymentId: PAYMENT_ID,
      razorpaySignature: SIGNATURE,
    });
    expect(orderIdRef.current).toMatch(/^[0-9a-f-]{36}$/i);

    // Cart is emptied after a settled payment.
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const raw = window.localStorage.getItem("veggiedoor:cart");
          return raw ? JSON.parse(raw).state.items.length : 0;
        }),
      )
      .toBe(0);
  });

  test("a tampered signature keeps the order unpaid and surfaces a retry path", async ({
    page,
    context,
  }) => {
    await signIn(context, page);
    await stubRazorpayModal(page, {
      razorpay_order_id: GATEWAY_ORDER_ID,
      razorpay_payment_id: PAYMENT_ID,
      razorpay_signature: `${SIGNATURE.slice(0, -1)}0`,
    });
    const orderIdRef: { current: string | null } = { current: null };
    const captured = await stubPaymentServerFns(page, orderIdRef);

    await page.evaluate((cart) => window.localStorage.setItem("veggiedoor:cart", cart), CART);
    await page.goto("/checkout", { waitUntil: "networkidle" });

    await fillAddressAndAdvanceToPayment(page);
    await page
      .getByRole("button", { name: /place order/i })
      .first()
      .click();

    await expect(
      page.getByText(/payment did not complete|could not|failed|retry/i).first(),
    ).toBeVisible({ timeout: 30_000 });
    expect(captured.signatureValid).toBe(false);
    await expect(page.getByText(/order confirmed/i)).toHaveCount(0);
  });
});
