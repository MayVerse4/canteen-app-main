-- Enable the pgcrypto extension for password hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Create canteen_staff_codes table for secure staff access
CREATE TABLE IF NOT EXISTS public.canteen_staff_codes (
  canteen_id uuid PRIMARY KEY REFERENCES public.canteens(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Enable RLS on canteen_staff_codes
ALTER TABLE public.canteen_staff_codes ENABLE ROW LEVEL SECURITY;

-- Create policy to prevent direct access to staff codes
CREATE POLICY "No direct access to canteen_staff_codes" ON public.canteen_staff_codes
FOR ALL USING (false) WITH CHECK (false);

-- Insert staff access codes (hashed) for each canteen
INSERT INTO public.canteen_staff_codes (canteen_id, code_hash)
SELECT 
  id,
  crypt('staff123', gen_salt('bf'))
FROM public.canteens
WHERE is_active = true
ON CONFLICT (canteen_id) DO UPDATE SET
  code_hash = EXCLUDED.code_hash,
  updated_at = now();

-- Create trigger for automatic timestamp updates on canteen_staff_codes
CREATE TRIGGER update_canteen_staff_codes_updated_at
  BEFORE UPDATE ON public.canteen_staff_codes
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();