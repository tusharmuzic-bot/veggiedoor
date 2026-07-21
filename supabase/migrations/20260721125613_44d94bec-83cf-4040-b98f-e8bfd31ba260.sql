ALTER TABLE public.media_files ADD COLUMN IF NOT EXISTS tags text[] DEFAULT '{}'::text[];
CREATE INDEX IF NOT EXISTS idx_media_files_tags ON public.media_files USING GIN (tags);
CREATE INDEX IF NOT EXISTS idx_media_files_folder ON public.media_files (folder);