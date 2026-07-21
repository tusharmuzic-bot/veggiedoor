
-- 1. Import runs history
CREATE TABLE public.import_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  mode text NOT NULL,
  file_name text,
  total int NOT NULL DEFAULT 0,
  ok_count int NOT NULL DEFAULT 0,
  error_count int NOT NULL DEFAULT 0,
  results jsonb NOT NULL DEFAULT '[]'::jsonb,
  failed_rows jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.import_runs TO authenticated;
GRANT ALL ON public.import_runs TO service_role;
ALTER TABLE public.import_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read import runs" ON public.import_runs FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins insert import runs" ON public.import_runs FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') AND actor_id = auth.uid());
CREATE POLICY "Admins update import runs" ON public.import_runs FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete import runs" ON public.import_runs FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX import_runs_created_idx ON public.import_runs (created_at DESC);
CREATE TRIGGER import_runs_updated_at BEFORE UPDATE ON public.import_runs
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. Admin activity log: add route + email metadata columns
ALTER TABLE public.admin_activity_log ADD COLUMN IF NOT EXISTS route text;
ALTER TABLE public.admin_activity_log ADD COLUMN IF NOT EXISTS actor_email text;

-- 3. Media files: variants + preset for responsive images
ALTER TABLE public.media_files ADD COLUMN IF NOT EXISTS variants jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.media_files ADD COLUMN IF NOT EXISTS preset text;
