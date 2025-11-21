-- Fix search path for the check_usn_booking_conflict function
CREATE OR REPLACE FUNCTION public.check_usn_booking_conflict(
  check_usn text,
  check_date date,
  check_time text,
  check_canteen_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  usn_list text[];
  member record;
BEGIN
  -- Check if the main booker has this USN
  IF EXISTS (
    SELECT 1 FROM public.bookings b
    JOIN public.profiles p ON b.user_id = p.user_id
    WHERE p.usn = check_usn
    AND b.booking_date = check_date
    AND b.time_slot = check_time
    AND b.canteen_id = check_canteen_id
    AND b.status = 'confirmed'
  ) THEN
    RETURN true;
  END IF;

  -- Check if USN is in additional_members of any booking
  FOR member IN 
    SELECT additional_members FROM public.bookings
    WHERE booking_date = check_date
    AND time_slot = check_time
    AND canteen_id = check_canteen_id
    AND status = 'confirmed'
    AND additional_members IS NOT NULL
  LOOP
    usn_list := ARRAY(SELECT jsonb_array_elements_text(member.additional_members::jsonb));
    IF check_usn = ANY(usn_list) THEN
      RETURN true;
    END IF;
  END LOOP;

  RETURN false;
END;
$$;