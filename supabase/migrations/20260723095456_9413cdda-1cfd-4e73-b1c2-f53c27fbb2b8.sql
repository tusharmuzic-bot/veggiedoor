DROP POLICY IF EXISTS "Authenticated can insert propagation metrics" ON public.propagation_metrics;
DROP POLICY IF EXISTS "Authenticated can update own metric ack" ON public.propagation_metrics;

CREATE POLICY "Users insert own propagation metrics"
  ON public.propagation_metrics FOR INSERT TO authenticated
  WITH CHECK (actor_id = auth.uid());

CREATE POLICY "Users update own propagation metrics"
  ON public.propagation_metrics FOR UPDATE TO authenticated
  USING (actor_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (actor_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role));