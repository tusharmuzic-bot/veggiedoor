
-- Check if product_reviews table exists and if not, create it
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'product_reviews') THEN
        CREATE TABLE public.product_reviews (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            product_id uuid REFERENCES public.products(id) ON DELETE CASCADE NOT NULL,
            user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
            user_name text NOT NULL,
            rating integer CHECK (rating >= 1 AND rating <= 5) NOT NULL,
            comment text,
            created_at timestamptz DEFAULT now() NOT NULL
        );

        GRANT SELECT, INSERT ON public.product_reviews TO authenticated;
        GRANT SELECT ON public.product_reviews TO anon;
        GRANT ALL ON public.product_reviews TO service_role;

        ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;

        CREATE POLICY "Anyone can read reviews" ON public.product_reviews FOR SELECT USING (true);
        CREATE POLICY "Authenticated users can create reviews" ON public.product_reviews FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

        -- Add some sample reviews
        INSERT INTO public.product_reviews (product_id, user_name, rating, comment)
        SELECT id, 'Amit S.', 5, 'Fresh and crunchy! Best carrots I have ever had.'
        FROM public.products WHERE slug = 'organic-carrots' LIMIT 1;

        INSERT INTO public.product_reviews (product_id, user_name, rating, comment)
        SELECT id, 'Priya R.', 4, 'Very sweet and juicy apples.'
        FROM public.products WHERE slug = 'kashmiri-apples' LIMIT 1;
        
        INSERT INTO public.product_reviews (product_id, user_name, rating, comment)
        SELECT id, 'Rahul K.', 5, 'Excellent quality spinach, very fresh.'
        FROM public.products WHERE slug = 'fresh-spinach' LIMIT 1;
    END IF;
END $$;
