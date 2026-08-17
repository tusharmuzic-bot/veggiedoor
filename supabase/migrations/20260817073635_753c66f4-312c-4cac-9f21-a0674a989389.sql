-- Revoke EXECUTE from PUBLIC for the new tracking function
REVOKE EXECUTE ON FUNCTION public.update_rider_location(numeric, numeric) FROM PUBLIC;

-- Revoke EXECUTE from PUBLIC for existing logistics-related security definer functions if they were flagging
-- (Linter flagged 8 issues, likely new ones or existing ones newly surfaced)
REVOKE EXECUTE ON FUNCTION public.verify_delivery_otp(uuid, text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.recompute_order_totals(uuid) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.increment_payment_metric(text, uuid, bigint) FROM PUBLIC;

-- Ensure ONLY authenticated users can execute the location update
GRANT EXECUTE ON FUNCTION public.update_rider_location(numeric, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_delivery_otp(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.recompute_order_totals(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_payment_metric(text, uuid, bigint) TO authenticated;
