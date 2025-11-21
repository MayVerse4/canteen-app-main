-- Fix staff_register function to bypass RLS restrictions
CREATE OR REPLACE FUNCTION public.staff_register(p_canteen_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  staff_count integer;
  current_user_type text;
BEGIN
  IF p_canteen_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Canteen is required');
  END IF;

  -- Get current user's type
  SELECT user_type INTO current_user_type
  FROM public.profiles
  WHERE user_id = auth.uid();

  -- Only allow if user is not already staff (prevent duplicate staff registration)
  IF current_user_type = 'staff' THEN
    RETURN json_build_object('success', false, 'error', 'Already registered as staff');
  END IF;

  -- Count existing staff linked to this canteen
  SELECT COUNT(*) INTO staff_count
  FROM public.profiles
  WHERE user_type = 'staff' AND canteen_id = p_canteen_id;

  IF staff_count >= 2 THEN
    RETURN json_build_object('success', false, 'error', 'Staff limit (2) reached for this canteen');
  END IF;

  -- Use a direct SQL command with SECURITY DEFINER to bypass RLS
  -- This allows the function to update user_type even though the trigger normally prevents it
  EXECUTE format('UPDATE public.profiles SET user_type = ''staff'', canteen_id = %L, updated_at = now() WHERE user_id = %L', 
                 p_canteen_id, auth.uid());

  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Profile not found for current user');
  END IF;

  RETURN json_build_object('success', true);
END;
$function$;