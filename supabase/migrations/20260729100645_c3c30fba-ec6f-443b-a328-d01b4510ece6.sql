CREATE OR REPLACE FUNCTION public.resend_delivery(_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  src public.notification_deliveries%ROWTYPE;
  prefs public.notification_preferences%ROWTYPE;
  ch text;
  cat text;
  channel_master boolean;
  category_channel jsonb;
  new_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  SELECT * INTO src FROM public.notification_deliveries WHERE id = _id AND user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'delivery not found'; END IF;

  ch  := COALESCE(src.channel, 'in_app');
  cat := src.category::text;

  SELECT * INTO prefs FROM public.notification_preferences WHERE user_id = auth.uid();
  IF FOUND THEN
    IF prefs.enabled = false THEN
      RAISE EXCEPTION 'notifications are disabled in your preferences';
    END IF;

    IF prefs.categories IS NOT NULL AND (prefs.categories -> cat) = 'false'::jsonb THEN
      RAISE EXCEPTION 'category "%" is disabled in your preferences', cat;
    END IF;

    channel_master := CASE ch
      WHEN 'in_app' THEN COALESCE(prefs.in_app_enabled, true)
      WHEN 'email'  THEN COALESCE(prefs.email_enabled, true)
      WHEN 'sms'    THEN COALESCE(prefs.sms_enabled, true)
      WHEN 'push'   THEN COALESCE(prefs.push_enabled, true)
      ELSE true
    END;
    IF channel_master = false THEN
      RAISE EXCEPTION 'channel "%" is disabled in your preferences', ch;
    END IF;

    IF prefs.channel_categories IS NOT NULL THEN
      category_channel := prefs.channel_categories -> cat;
      IF category_channel IS NOT NULL AND (category_channel -> ch) = 'false'::jsonb THEN
        RAISE EXCEPTION 'channel "%" for category "%" is disabled in your preferences', ch, cat;
      END IF;
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.notification_snoozes s
    WHERE s.user_id = auth.uid() AND s.until_at > now()
      AND (s.category IS NULL OR s.category::text = cat)
  ) THEN
    RAISE EXCEPTION 'this category is snoozed';
  END IF;

  INSERT INTO public.notification_deliveries
    (campaign_id, user_id, channel, title, body, image_url, icon, category, priority, cta_label, cta_link, metadata)
  VALUES
    (NULL, src.user_id, src.channel, src.title, src.body, src.image_url, src.icon, src.category, src.priority,
     src.cta_label, src.cta_link,
     COALESCE(src.metadata, '{}'::jsonb) || jsonb_build_object('resend_of', src.id, 'resent_at', now()))
  RETURNING id INTO new_id;

  RETURN new_id;
END $function$;

-- Customer avatar uploads: own folder inside cms-media/avatars/<uid>/
CREATE POLICY "Users upload own avatar"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'cms-media'
  AND (storage.foldername(name))[1] = 'avatars'
  AND (storage.foldername(name))[2] = auth.uid()::text
);

CREATE POLICY "Users update own avatar"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'cms-media'
  AND (storage.foldername(name))[1] = 'avatars'
  AND (storage.foldername(name))[2] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'cms-media'
  AND (storage.foldername(name))[1] = 'avatars'
  AND (storage.foldername(name))[2] = auth.uid()::text
);

CREATE POLICY "Users delete own avatar"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'cms-media'
  AND (storage.foldername(name))[1] = 'avatars'
  AND (storage.foldername(name))[2] = auth.uid()::text
);