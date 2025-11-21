-- Create table to store per-canteen staff access codes (hashed)
CREATE TABLE IF NOT EXISTS public.canteen_staff_codes (
  canteen_id uuid PRIMARY KEY REFERENCES public.canteens(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS for security (no permissive policies by default)
ALTER TABLE public.canteen_staff_codes ENABLE ROW LEVEL SECURITY;

-- Reuse the shared updated_at trigger function
DO $$ BEGIN
  -- Create trigger only if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'update_canteen_staff_codes_updated_at'
  ) THEN
    CREATE TRIGGER update_canteen_staff_codes_updated_at
    BEFORE UPDATE ON public.canteen_staff_codes
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
  END IF;
END $$;

-- Seed default staff code for canteens missing a code
-- Uses functions from the `extensions` schema (pgcrypto)
INSERT INTO public.canteen_staff_codes (canteen_id, code_hash)
SELECT c.id, extensions.crypt('staff123', extensions.gen_salt('bf'))
FROM public.canteens c
LEFT JOIN public.canteen_staff_codes s ON s.canteen_id = c.id
WHERE s.canteen_id IS NULL;

-- Note: The project already includes `public.verify_staff_code(p_canteen_id uuid, p_code text)`
-- which reads from this table and returns a JSON success object. We intentionally do not alter it here.
