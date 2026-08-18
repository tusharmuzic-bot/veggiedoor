ALTER TABLE public.rider_availability
  ADD COLUMN IF NOT EXISTS kyc_status text NOT NULL DEFAULT 'not_submitted',
  ADD COLUMN IF NOT EXISTS kyc_notes text,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_by uuid;

DO $$ BEGIN
  ALTER TABLE public.rider_availability
    ADD CONSTRAINT rider_availability_kyc_status_check
    CHECK (kyc_status IN ('not_submitted','submitted','approved','rejected'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS public.rider_kyc_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  doc_type text NOT NULL CHECK (doc_type IN ('aadhaar','pan','driving_license','vehicle_rc','insurance','bank_proof')),
  doc_number text,
  file_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewer_notes text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (rider_id, doc_type)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rider_kyc_documents TO authenticated;
GRANT ALL ON public.rider_kyc_documents TO service_role;

ALTER TABLE public.rider_kyc_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Riders manage own kyc" ON public.rider_kyc_documents;
CREATE POLICY "Riders manage own kyc" ON public.rider_kyc_documents
  FOR ALL TO authenticated
  USING (rider_id = auth.uid())
  WITH CHECK (rider_id = auth.uid());

DROP POLICY IF EXISTS "Admins manage all kyc" ON public.rider_kyc_documents;
CREATE POLICY "Admins manage all kyc" ON public.rider_kyc_documents
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

DROP TRIGGER IF EXISTS trg_rider_kyc_updated ON public.rider_kyc_documents;
CREATE TRIGGER trg_rider_kyc_updated BEFORE UPDATE ON public.rider_kyc_documents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.process_rider_withdrawal()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    current_balance DECIMAL(12, 2);
    rider_kyc text;
BEGIN
    IF (TG_OP = 'INSERT') THEN
        SELECT kyc_status INTO rider_kyc FROM public.rider_availability WHERE user_id = NEW.rider_id;
        IF COALESCE(rider_kyc, 'not_submitted') <> 'approved' THEN
            RAISE EXCEPTION 'Rider is not KYC approved for payouts';
        END IF;

        SELECT balance INTO current_balance FROM public.rider_wallets WHERE rider_id = NEW.rider_id;
        IF current_balance IS NULL OR current_balance < NEW.amount THEN
            RAISE EXCEPTION 'Insufficient balance';
        END IF;

        UPDATE public.rider_wallets
        SET balance = balance - NEW.amount,
            updated_at = NOW()
        WHERE rider_id = NEW.rider_id;

        INSERT INTO public.rider_logs (rider_id, action, metadata)
        VALUES (NEW.rider_id, 'withdrawal_requested', jsonb_build_object('withdrawal_id', NEW.id, 'amount', NEW.amount));
    END IF;
    RETURN NEW;
END;
$function$;