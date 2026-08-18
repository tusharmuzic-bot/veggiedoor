/**
 * Real-time rider payout initiation via Razorpay Payouts.
 */
import { requireRazorpayApiKeys } from "@/lib/razorpay-credentials.server";
import { getProviderValues } from "@/lib/payment-credentials.server";

export type PayoutResult = {
  ok: boolean;
  payoutId?: string;
  status: string;
  error?: string;
};

/**
 * Initiates a real payout to the rider's bank account via Razorpay Payouts (RazorpayX).
 */
export async function initiateRiderPayout(input: {
  withdrawalId: string;
  riderId: string;
  amount: number;
  bankDetails: {
    account_number: string;
    ifsc: string;
    beneficiary_name: string;
  };
}): Promise<PayoutResult> {
  try {
    const { keyId, keySecret } = await requireRazorpayApiKeys();
    const payoutConfig = await getProviderValues("razorpay_payouts");
    const accountNumber = payoutConfig.account_number;

    if (!accountNumber) {
      return {
        ok: false,
        status: "failed",
        error: "Razorpay Payouts account number is not configured in Admin → Payment config",
      };
    }

    // 1. Create a Contact if not exists (In a real app, we might store Razorpay contact_id on the rider)
    // For this implementation, we'll create a new contact or use a generic one if needed.
    // However, Razorpay Payouts usually requires a contact and a fund_account.
    
    // Step 1: Create/Get Contact
    const contactResp = await fetch("https://api.razorpay.com/v1/contacts", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: input.bankDetails.beneficiary_name,
        type: "vendor",
        reference_id: input.riderId,
      }),
    });
    
    if (!contactResp.ok && contactResp.status !== 400) { // 400 might mean already exists if we check error code
       const err = await contactResp.text();
       console.error("[payout] contact creation failed", err);
       // We'll try to proceed or handle "already exists" if we had the logic, 
       // but for this flow we assume fresh or we'd search.
    }
    
    const contact = await contactResp.json() as { id: string };
    const contactId = contact.id;

    // Step 2: Create Fund Account
    const fundAccountResp = await fetch("https://api.razorpay.com/v1/fund_accounts", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contact_id: contactId,
        account_type: "bank_account",
        bank_account: {
          name: input.bankDetails.beneficiary_name,
          ifsc: input.bankDetails.ifsc,
          account_number: input.bankDetails.account_number,
        },
      }),
    });

    if (!fundAccountResp.ok) {
      const err = await fundAccountResp.text();
      console.error("[payout] fund account creation failed", err);
      return { ok: false, status: "failed", error: "Failed to link rider bank account" };
    }

    const fundAccount = await fundAccountResp.json() as { id: string };
    const fundAccountId = fundAccount.id;

    // Step 3: Create Payout
    const amountPaise = Math.round(input.amount * 100);
    const payoutResp = await fetch("https://api.razorpay.com/v1/payouts", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        account_number: accountNumber,
        fund_account_id: fundAccountId,
        amount: amountPaise,
        currency: "INR",
        mode: "IMPS",
        purpose: "payout",
        reference_id: input.withdrawalId,
        queue_if_low_balance: true,
      }),
    });

    const result = await payoutResp.json() as { id?: string; status?: string; error?: { description: string } };

    if (!payoutResp.ok) {
      console.error("[payout] creation failed", result);
      return { ok: false, status: "failed", error: result.error?.description || "Payout creation failed" };
    }

    return {
      ok: true,
      payoutId: result.id,
      status: result.status || "processing",
    };
  } catch (e) {
    console.error("[payout] unexpected error", e);
    return { ok: false, status: "failed", error: String(e) };
  }
}
