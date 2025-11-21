-- Cap staff per canteen to 2 and add staff_exists RPC

-- Update staff_register to enforce max 2 staff per canteen
CREATE OR REPLACE FUNCTION public.staff_register(p_canteen_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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

  IF staff_count >= 2 THEN
    RETURN json_build_object('success', false, 'error', 'Staff limit (2) reached for this canteen');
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
$function$;

-- New helper: check if a staff account exists for a canteen/email
CREATE OR REPLACE FUNCTION public.staff_exists(p_canteen_id uuid, p_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE lower(college_email) = lower(p_email)
      AND lower(user_type) = 'staff'
      AND canteen_id = p_canteen_id
  );
$function$;