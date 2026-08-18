import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getRiderProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("rider_availability")
      .select("*")
      .eq("user_id", context.userId)
      .maybeSingle();
    
    if (error) throw error;
    return data;
  });

export const setRiderOnlineStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ isOnline: z.boolean() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("rider_availability")
      .update({ 
        is_online: data.isOnline,
        status: data.isOnline ? 'available' : 'offline'
      })
      .eq("user_id", context.userId);
    
    if (error) throw error;

    await context.supabase.from("rider_logs").insert({
      rider_id: context.userId,
      action: data.isOnline ? 'online' : 'offline',
      metadata: { timestamp: new Date().toISOString() }
    });

    return { ok: true };
  });

export const getAssignedOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("orders")
      .select("*")
      .eq("driver_id", context.userId)
      .in("status", ["confirmed", "preparing", "packed", "out_for_delivery"])
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return data;
  });

export const updateRiderLocation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ lat: z.number(), lng: z.number() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("update_rider_location", {
      _lat: data.lat,
      _lng: data.lng,
    });
    if (error) throw error;
    return { ok: true };
  });

export const updateOrderStatusRider = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ orderId: z.string().uuid(), status: z.string() }).parse(data))
  .handler(async ({ data, context }) => {
    const updates: any = { status: data.status };
    
    // Set commission on delivery (mocking ₹40 per order)
    if (data.status === 'delivered') {
      updates.rider_commission = 40;
      updates.rider_payment_status = 'pending';
    }

    const { error } = await context.supabase
      .from("orders")
      .update(updates)
      .eq("id", data.orderId);
    
    if (error) throw error;

    await context.supabase.from("order_status_events").insert({
      order_id: data.orderId,
      status: data.status,
      note: `Status updated to ${data.status.replace(/_/g, " ")} by rider`,
    });

    await context.supabase.from("rider_logs").insert({
      rider_id: context.userId,
      action: 'status_change',
      metadata: { order_id: data.orderId, status: data.status }
    });

    // If delivered, release the rider
    if (data.status === 'delivered') {
      await context.supabase
        .from("rider_availability")
        .update({ status: 'available' })
        .eq("user_id", context.userId);
    }

    return { ok: true };
  });

export const requestRiderPayout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ orderId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("orders")
      .update({ rider_payment_status: 'requested' })
      .eq("id", data.orderId)
      .eq("driver_id", context.userId);
    
    if (error) throw error;
    return { ok: true };
  });

export const signupRider = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ 
    email: z.string().email(),
    password: z.string().min(6),
    name: z.string().min(2),
    phone: z.string().optional()
  }).parse(data))
  .handler(async ({ data }) => {
    // Import admin client inside handler to avoid client bundle inclusion
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    
    // 1. Create the user via service role client (bypasses all auth restrictions)
    const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.name }
    });

    if (authError) {
      // Log failed signup attempt using a placeholder UUID for the rider_id since auth creation failed
      await supabaseAdmin.from("rider_logs").insert({
        rider_id: '00000000-0000-0000-0000-000000000000',
        action: 'signup_failed',
        metadata: { 
          email: data.email, 
          error: authError.message,
          timestamp: new Date().toISOString()
        }
      });
      throw authError;
    }
    
    if (!authUser.user) throw new Error("Failed to create user account");

    // 2. Assign 'rider' role
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .upsert(
        { user_id: authUser.user.id, role: 'rider' as any },
        { onConflict: 'user_id,role' }
      );
    
    if (roleError) throw roleError;

    // 3. Create rider_availability record
    const { error: availError } = await supabaseAdmin
      .from("rider_availability")
      .insert({
        user_id: authUser.user.id,
        name: data.name,
        phone: data.phone,
        status: 'offline',
        is_online: false
      });
    
    if (availError) throw availError;

    // 4. Log the signup
    await supabaseAdmin.from("rider_logs").insert({
      rider_id: authUser.user.id,
      action: 'signup',
      metadata: { email: data.email }
    });

    return { ok: true };
  });

export const adminRequestWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ 
    riderId: z.string().uuid(),
    amount: z.number().positive() 
  }).parse(data))
  .handler(async ({ data, context }) => {
    // Check admin role
    const { data: roleData } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["admin", "super_admin"])
      .maybeSingle();
    
    if (!roleData) throw new Response("Unauthorized", { status: 401 });

    const { error } = await context.supabase
      .from("rider_withdrawals")
      .insert({
        rider_id: data.riderId,
        amount: data.amount,
        status: 'pending'
      });
    
    if (error) throw error;

    // Log admin action
    await context.supabase.from("admin_activity_log").insert({
      action: 'admin_withdrawal_request',
      entity: 'rider_withdrawals',
      actor_id: context.userId,
      actor_email: context.claims?.email,
      metadata: { rider_id: data.riderId, amount: data.amount },
      route: '/admin/logistics'
    });

    return { ok: true };
  });

export const getRiderOrderHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("orders")
      .select("*")
      .eq("driver_id", context.userId)
      .eq("status", "delivered")
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return data;
  });

export const getRiderWallet = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("rider_wallets")
      .select("*")
      .eq("rider_id", context.userId)
      .maybeSingle();
    
    if (error) throw error;
    return data || { balance: 0, total_withdrawn: 0, pending_earnings: 0 };
  });

export const getRiderWithdrawals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("rider_withdrawals")
      .select("*")
      .eq("rider_id", context.userId)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return data;
  });

export const requestWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ amount: z.number().positive() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("rider_withdrawals")
      .insert({
        rider_id: context.userId,
        amount: data.amount,
        status: 'pending'
      });
    
    if (error) throw error;
    return { ok: true };
  });

export const getAllRiderEarnings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Check if user is admin
    const { data: roleData } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["admin", "super_admin"])
      .maybeSingle();
    
    if (!roleData) throw new Error("Unauthorized: Admin access required");

    // Get wallets and pending withdrawals
    const { data: wallets, error: wError } = await context.supabase
      .from("rider_wallets")
      .select("*, rider:rider_id (name, phone)");
    
    if (wError) throw wError;

    const { data: withdrawals, error: dError } = await context.supabase
      .from("rider_withdrawals")
      .select(`
        *, 
        rider:rider_id (name),
        approved_by_user:approved_by (email),
        paid_by_user:paid_by (email)
      `)
      .in("status", ["pending", "approved"])
      .order("created_at", { ascending: false });

    if (dError) throw dError;

    const { data: completedWithdrawals, error: cError } = await context.supabase
      .from("rider_withdrawals")
      .select(`
        *, 
        rider:rider_id (name),
        approved_by_user:approved_by (email),
        paid_by_user:paid_by (email)
      `)
      .eq("status", "completed")
      .order("updated_at", { ascending: false })
      .limit(20);

    if (cError) throw cError;

    return { wallets, withdrawals, completedWithdrawals };
  });

export const updateWithdrawalStatusAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ 
    withdrawalId: z.string().uuid(), 
    status: z.enum(['approved', 'processing', 'paid', 'failed', 'rejected', 'cancelled']) 
  }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: roleData } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["admin", "super_admin"])
      .maybeSingle();
    
    if (!roleData) throw new Response("Unauthorized", { status: 401 });

    const { data: withdrawal, error: getError } = await context.supabase
      .from("rider_withdrawals")
      .select("*")
      .eq("id", data.withdrawalId)
      .single();
    
    if (getError || !withdrawal) throw new Error("Withdrawal not found");

    const updates: any = { status: data.status, updated_at: new Date().toISOString() };
    
    if (data.status === 'approved') {
      updates.approved_by = context.userId;
    } else if (data.status === 'processing') {
      // START REAL PAYOUT PROCESS
      const { initiateRiderPayout } = await import('@/lib/rider-payout.server');
      
      // Get bank details for the rider
      const { data: bankDetails } = await context.supabase
        .from('rider_bank_details')
        .select('*')
        .eq('rider_id', withdrawal.rider_id)
        .maybeSingle();
      
      if (!bankDetails || !bankDetails.account_number_encrypted) {
        throw new Error("Rider has no verified bank details. Please ask them to update their profile.");
      }

      const payout = await initiateRiderPayout({
        withdrawalId: withdrawal.id,
        riderId: withdrawal.rider_id,
        amount: Number(withdrawal.amount),
        bankDetails: {
          account_number: bankDetails.account_number_encrypted,
          ifsc: bankDetails.ifsc_code,
          beneficiary_name: bankDetails.account_holder_name
        }
      });

      if (!payout.ok) {
        // Log failure
        await context.supabase.from("rider_logs").insert({
          rider_id: withdrawal.rider_id,
          action: 'payout_failed',
          metadata: { 
            withdrawal_id: withdrawal.id, 
            error: payout.error,
            timestamp: new Date().toISOString()
          }
        });
        throw new Error(payout.error || "Payout initiation failed");
      }

      updates.external_payout_id = payout.payoutId;
      updates.payout_data = {
        gateway: 'RazorpayPayouts',
        status: payout.status,
        timestamp: new Date().toISOString()
      };
    } else if (data.status === 'paid') {
      updates.paid_by = context.userId;
      updates.payout_date = new Date().toISOString();
      updates.payout_data = {
        ...(withdrawal.payout_data as object || {}),
        gateway: 'RazorpayPayouts',
        transfer_mode: 'IMPS',
        reference: `REFD-${Date.now()}`
      };
    }


    const { error } = await context.supabase
      .from("rider_withdrawals")
      .update(updates)
      .eq("id", data.withdrawalId);
    
    if (error) throw error;

    // Log the update
    await context.supabase.from("admin_activity_log").insert({
      action: `withdrawal_${data.status}`,
      entity: "rider_withdrawals",
      entity_id: data.withdrawalId,
      actor_id: context.userId,
      actor_email: context.claims?.email,
      metadata: { 
        status: data.status,
        payout_id: updates.external_payout_id || withdrawal.external_payout_id,
        timestamp: new Date().toISOString()
      },
      route: '/admin/logistics'
    });

    return { ok: true };
  });

export const approveWithdrawalAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ withdrawalId: z.string().uuid(), status: z.enum(['completed', 'failed']) }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: roleData } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["admin", "super_admin"])
      .maybeSingle();
    
    if (!roleData) throw new Error("Unauthorized");

    const { error } = await context.supabase
      .from("rider_withdrawals")
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .eq("id", data.withdrawalId);
    
    if (error) throw error;
    return { ok: true };
  });

export const updateRiderProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ 
    name: z.string().min(2),
    phone: z.string().optional(),
    is_online: z.boolean().optional()
  }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("rider_availability")
      .update({ 
        name: data.name,
        phone: data.phone,
        ...(data.is_online !== undefined ? { is_online: data.is_online } : {})
      })
      .eq("user_id", context.userId);
    
    if (error) throw error;

    await context.supabase.from("rider_logs").insert({
      rider_id: context.userId,
      action: 'profile_update',
      metadata: { timestamp: new Date().toISOString() }
    });

    return { ok: true };
  });

export const getOnboardingStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("rider_availability")
      .select("onboarding_completed, photo_url, phone, name")
      .eq("user_id", context.userId)
      .maybeSingle();
    
    if (error) throw error;
    return data;
  });

export const completeOnboarding = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ 
    name: z.string().min(2),
    phone: z.string().min(10),
    photo_url: z.string().url()
  }).parse(data))
  .handler(async ({ data, context }) => {
    // 1. Log onboarding stage: capturing_details
    await context.supabase.from("rider_logs").insert({
      rider_id: context.userId,
      action: 'onboarding_step',
      metadata: { step: 'details', status: 'pending' }
    });

    const { error } = await context.supabase
      .from("rider_availability")
      .update({ 
        name: data.name,
        phone: data.phone,
        photo_url: data.photo_url,
        onboarding_completed: true
      })
      .eq("user_id", context.userId);

    
    if (error) throw error;

    await context.supabase.from("rider_logs").insert({
      rider_id: context.userId,
      action: 'onboarding_complete',
      metadata: { timestamp: new Date().toISOString(), photo_captured: true }
    });

    return { ok: true };
  });

export const getAllRidersAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Check admin role
    const { data: roleData } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["admin", "super_admin"])
      .maybeSingle();
    
    if (!roleData) throw new Response("Unauthorized", { status: 401 });

    const { data, error } = await context.supabase
      .from("rider_availability")
      .select("*, profiles:user_id (created_at)")
      .order("created_at", { foreignTable: "profiles", ascending: false });
    
    if (error) throw error;
    return data;
  });

export const getRiderDetailedLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ riderId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: logs, error } = await context.supabase
      .from("rider_logs")
      .select("*")
      .eq("rider_id", data.riderId)
      .order("created_at", { ascending: false });
    
    if (error) throw error;
    return logs;
  });

export const getRiderBankDetails = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("rider_bank_details")
      .select("*")
      .eq("rider_id", context.userId)
      .maybeSingle();
    
    if (error) throw error;
    return data;
  });

export const updateRiderBankDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ 
    account_holder_name: z.string().min(2),
    bank_name: z.string().min(2),
    account_number: z.string().min(8),
    ifsc_code: z.string().length(11),
    account_type: z.enum(['savings', 'current']).default('savings')
  }).parse(data))
  .handler(async ({ data, context }) => {
    // Masking logic
    const masked = `XXXX XXXX ${data.account_number.slice(-4)}`;
    
    const { error } = await context.supabase
      .from("rider_bank_details")
      .upsert({
        rider_id: context.userId,
        account_holder_name: data.account_holder_name,
        bank_name: data.bank_name,
        account_number_masked: masked,
        account_number_encrypted: data.account_number, // In production, encrypt this
        ifsc_code: data.ifsc_code,
        account_type: data.account_type,
        verification_status: 'pending',
        updated_at: new Date().toISOString()
      }, { onConflict: 'rider_id' });
    
    if (error) throw error;

    await context.supabase.from("rider_logs").insert({
      rider_id: context.userId,
      action: 'bank_details_update',
      metadata: { timestamp: new Date().toISOString() }
    });

    return { ok: true };
  });

export const getRiderBankDetailsAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ riderId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: roleData } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["admin", "super_admin"])
      .maybeSingle();
    
    if (!roleData) throw new Response("Unauthorized", { status: 401 });

    const { data: bank, error } = await context.supabase
      .from("rider_bank_details")
      .select("*")
      .eq("rider_id", data.riderId)
      .maybeSingle();
    
    if (error) throw error;
    return bank;
  });

export const verifyRiderBankAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ 
    riderId: z.string().uuid(),
    status: z.enum(['verified', 'failed']),
    error: z.string().optional()
  }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: roleData } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["admin", "super_admin"])
      .maybeSingle();
    
    if (!roleData) throw new Response("Unauthorized", { status: 401 });

    const { error } = await context.supabase
      .from("rider_bank_details")
      .update({
        verification_status: data.status,
        verification_error: data.error || null,
        updated_at: new Date().toISOString()
      })
      .eq("rider_id", data.riderId);
    
    if (error) throw error;

    await context.supabase.from("admin_activity_log").insert({
      action: `bank_verification_${data.status}`,
      entity: 'rider_bank_details',
      actor_id: context.userId,
      metadata: { rider_id: data.riderId, status: data.status, error: data.error },
      route: '/admin/logistics'
    });

    return { ok: true };
  });

export const triggerTestPayout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Check admin role
    const { data: roleData } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["admin", "super_admin"])
      .maybeSingle();
    
    if (!roleData) throw new Response("Unauthorized", { status: 401 });

    // Mock payout logic - in production this would call Razorpay
    await context.supabase.from("admin_activity_log").insert({
      action: 'trigger_test_payout',
      entity: 'payouts',
      actor_id: context.userId,
      actor_email: context.claims?.email,
      metadata: { timestamp: new Date().toISOString(), env: 'test' },
      route: '/admin/logistics'
    });

    return { ok: true, message: "Test payout cycle triggered" };
  });

