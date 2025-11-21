-- Update profiles table to use USN instead of year and make it required
ALTER TABLE public.profiles DROP COLUMN IF EXISTS year;
ALTER TABLE public.profiles ADD COLUMN usn text NOT NULL DEFAULT '';

-- Update the handle_new_user function to use USN
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, college_email, user_type, usn)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'user_type', 'student'),
    COALESCE(NEW.raw_user_meta_data ->> 'usn', '')
  );
  RETURN NEW;
END;
$$;

-- Add duration column to bookings table for 30min/1hour slots
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS duration_minutes integer NOT NULL DEFAULT 30;

-- Create function to check if USN is already booked at a time
CREATE OR REPLACE FUNCTION public.check_usn_booking_conflict(
  check_usn text,
  check_date date,
  check_time text,
  check_canteen_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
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
    usn_list := ARRAY(SELECT jsonb_array_elements_text(member.additional_members::jsonb -> 'usn'));
    IF check_usn = ANY(usn_list) THEN
      RETURN true;
    END IF;
  END LOOP;

  RETURN false;
END;
$$;