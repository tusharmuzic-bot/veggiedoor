/**
 * VeggieDoor Security Verification Script
 * 
 * This script verifies the existence and configuration of critical security triggers 
 * and function permissions as defined in the Security Audit Report.
 * 
 * Usage: bun scripts/verify-security.ts
 */

import { supabase } from "../src/integrations/supabase/client";

async function verify() {
  console.log("=== VeggieDoor Security Verification ===");
  console.log(`Timestamp: ${new Date().toISOString()}\n`);

  // 1. Verify Triggers
  console.log("--- Trigger Verification ---");
  const { data: triggers, error: tErr } = await supabase.rpc("read_query" as any, {
    query: `
      SELECT trg.tgname, rel.relname, p.prosecdef
      FROM pg_trigger trg
      JOIN pg_class rel ON trg.tgrelid = rel.oid
      JOIN pg_namespace ns ON rel.relnamespace = ns.oid
      JOIN pg_proc p ON trg.tgfoid = p.oid
      WHERE ns.nspname = 'public' 
        AND trg.tgname IN (
          'trg_enforce_order_item_pricing',
          'trg_enforce_order_totals_insert',
          'trg_enforce_order_payment_insert',
          'trg_enforce_order_customer_update',
          'trg_orders_set_invoice_number',
          'trg_referrals_enforce_credit',
          'trg_enforce_coupon_redemption_amount'
        );
    `
  } as any);

  if (tErr) {
    console.error("Error checking triggers:", tErr);
  } else {
    const found = (triggers as any[] || []).map(t => t.tgname);
    console.log(`Found ${found.length} critical triggers.`);
    found.forEach(name => console.log(`  [OK] ${name}`));
  }

  // 2. Verify Function Privileges
  console.log("\n--- Function Privilege Verification ---");
  const { data: funcs, error: fErr } = await supabase.rpc("read_query" as any, {
    query: `
      SELECT p.proname, has_function_privilege('public', p.oid, 'execute') as is_public
      FROM pg_proc p
      JOIN pg_namespace n ON p.pronamespace = n.oid
      WHERE n.nspname = 'public'
        AND p.proname IN ('publish_campaign', 'verify_delivery_otp', 'enforce_order_item_pricing');
    `
  } as any);

  if (fErr) {
    console.error("Error checking functions:", fErr);
  } else {
    (funcs as any[] || []).forEach(f => {
      const status = f.is_public ? "[FAIL] Publicly Executable" : "[OK] Restricted";
      console.log(`  ${status}: ${f.proname}`);
    });
  }

  console.log("\nVerification Complete.");
}

verify().catch(console.error);
