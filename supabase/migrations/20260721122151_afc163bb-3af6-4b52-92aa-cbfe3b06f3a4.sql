ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_unit_check;
ALTER TABLE public.products ADD CONSTRAINT products_unit_len_check CHECK (char_length(unit) BETWEEN 1 AND 32);