-- Enable the pgcrypto extension for password hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Insert staff access codes (hashed) for each canteen if they don't exist
INSERT INTO public.canteen_staff_codes (canteen_id, code_hash)
SELECT 
  id,
  crypt('staff123', gen_salt('bf'))
FROM public.canteens
WHERE is_active = true
ON CONFLICT (canteen_id) DO UPDATE SET
  code_hash = EXCLUDED.code_hash,
  updated_at = now();