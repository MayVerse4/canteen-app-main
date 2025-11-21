-- Add staff_register function to allow email-based staff onboarding with per-canteen cap (max 3)
CREATE OR REPLACE FUNCTION public.staff_register(p_canteen_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  staff_count integer;
BEGIN
  IF p_canteen_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Canteen is required');
  END IF;

  -- Count existing staff linked to this canteen
  SELECT COUNT(*) INTO staff_count
  FROM public.profiles
  WHERE user_type = 'staff' AND canteen_id = p_canteen_id;

  IF staff_count >= 3 THEN
    RETURN json_build_object('success', false, 'error', 'Staff limit reached for this canteen');
  END IF;

  -- Assign current user as staff for the canteen
  UPDATE public.profiles
  SET user_type = 'staff',
      canteen_id = p_canteen_id,
      updated_at = now()
  WHERE user_id = auth.uid();

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Profile not found for current user');
  END IF;

  RETURN json_build_object('success', true);
END;
$$;
