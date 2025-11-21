-- Fix the check_usn_booking_conflict function syntax error
CREATE OR REPLACE FUNCTION public.check_usn_booking_conflict(check_usn text, check_date date, check_time text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  member_record jsonb;
  member_usn text;
BEGIN
  -- Check if the main booker has this USN across ANY canteen
  IF EXISTS (
    SELECT 1 FROM public.bookings b
    JOIN public.profiles p ON b.user_id = p.user_id
    WHERE p.usn = check_usn
    AND b.booking_date = check_date
    AND b.time_slot = check_time
    AND b.status = 'confirmed'
  ) THEN
    RETURN true;
  END IF;

  -- Check if USN is in additional_members of any booking across ANY canteen
  FOR member_record IN 
    SELECT jsonb_array_elements(additional_members) as member
    FROM public.bookings
    WHERE booking_date = check_date
    AND time_slot = check_time
    AND status = 'confirmed'
    AND additional_members IS NOT NULL
    AND jsonb_array_length(additional_members) > 0
  LOOP
    -- Fixed: member_record is already the individual member, no need for .member
    member_usn := member_record->>'usn';
    IF member_usn = check_usn THEN
      RETURN true;
    END IF;
  END LOOP;

  RETURN false;
END;
$function$;