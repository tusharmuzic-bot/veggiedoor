-- Revoke EXECUTE on all public SECURITY DEFINER functions from anon and authenticated by default.
-- Only those explicitly needed for RLS or application logic should be granted back.

REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- 1. has_role: Needed for RLS policies for authenticated users.
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;

-- 2. handle_new_user: Trigger function for auth.users (runs as service_role usually, but revoking from public is good practice).
-- 3. grant_super_admin_owner: Trigger function for auth.users.
-- 4. enforce_referral_credit_amount: Trigger function.
-- 5. notify_order_status_change: Trigger function.
-- 6. notify_admins_on_new_order: Trigger function.
-- 7. trg_recompute_order_totals: Trigger function.
-- 8. trg_orders_lifecycle_timestamps: Trigger function.
-- 9. record_order_status_event: Trigger function.
-- 10. log_order_lifecycle_changes: Trigger function.
-- 11. ensure_user_preferences: Trigger function.
-- 12. enforce_single_default_payment: Trigger function.
-- 13. enforce_order_customer_update: Trigger function.
-- 14. enforce_order_totals_on_insert: Trigger function.
-- 15. enforce_order_payment_on_insert: Trigger function.
-- 16. enforce_order_item_pricing: Trigger function.
-- 17. enforce_coupon_redemption_amount: Trigger function.
-- 18. notify_admins_on_order_completion: Trigger function.
-- 19. set_invoice_number: Trigger function.

-- Trigger functions don't need explicit EXECUTE grants to anon/authenticated as they are invoked by the system/trigger owner.

-- 20. increment_payment_metric: This sounds like it should be protected or internal. 
-- Revoking it from public/anon is the right move unless the client really needs to call it.

-- 21. resend_delivery, mark_delivery_status: These sound like ADMIN functions.
-- They should definitely NOT be executable by anon.
-- If they are SECURITY DEFINER, they MUST check for admin role inside.

-- 22. verify_delivery_otp: Authenticated users (delivery partners or customers) might call this.
GRANT EXECUTE ON FUNCTION public.verify_delivery_otp(uuid, text) TO authenticated;

-- 23. get_public_page_seo: If this is for public SEO metadata, maybe it needs anon? 
-- But usually it's better to fetch via RLS on a table.
-- For now, revoking anon execute is safer.

-- 24. publish_campaign, mark_delivery_unread: Authenticated/Admin functions.
GRANT EXECUTE ON FUNCTION public.publish_campaign(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_delivery_unread(uuid) TO authenticated;
