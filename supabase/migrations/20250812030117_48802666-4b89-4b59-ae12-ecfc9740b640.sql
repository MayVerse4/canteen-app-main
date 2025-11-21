-- Add staff_access_code column for canteens if it doesn't exist
ALTER TABLE public.canteens
ADD COLUMN IF NOT EXISTS staff_access_code text;

-- Create a SECURITY DEFINER function to verify staff access code by canteen
CREATE OR REPLACE FUNCTION public.verify_staff_code(
  canteen_id uuid,
  access_code text
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_valid boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM public.canteens c
    WHERE c.id = verify_staff_code.canteen_id
      AND c.staff_access_code IS NOT NULL
      AND c.staff_access_code = verify_staff_code.access_code
  ) INTO is_valid;

  RETURN COALESCE(is_valid, false);
END;
$$;

-- Ensure anon and authenticated roles can call it
GRANT EXECUTE ON FUNCTION public.verify_staff_code(uuid, text) TO anon, authenticated;