-- Recreate staff_onboard function with proper crypt function access
CREATE OR REPLACE FUNCTION public.staff_onboard(p_canteen_id uuid, p_code text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public, extensions'
AS $function$
DECLARE
  stored_hash text;
BEGIN
  IF p_code IS NULL OR length(trim(p_code)) = 0 THEN
    RETURN json_build_object('success', false, 'error', 'Code required');
  END IF;

  SELECT code_hash INTO stored_hash
  FROM public.canteen_staff_codes
  WHERE canteen_id = p_canteen_id;

  IF stored_hash IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'No staff code configured for canteen');
  END IF;

  -- Use fully qualified crypt function
  IF public.crypt(p_code, stored_hash) <> stored_hash THEN
    RETURN json_build_object('success', false, 'error', 'Invalid code');
  END IF;

  UPDATE public.profiles
  SET user_type = 'staff',
      canteen_id = p_canteen_id,
      updated_at = now()
  WHERE user_id = auth.uid();

  RETURN json_build_object('success', true);
END;
$function$;