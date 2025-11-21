-- Create atomic booking function with capacity and USN conflict checking
CREATE OR REPLACE FUNCTION public.create_booking_atomic(
  p_user_id uuid,
  p_canteen_id uuid,
  p_table_id uuid,
  p_booking_date date,
  p_time_slot text,
  p_party_size integer,
  p_additional_members jsonb DEFAULT '[]'::jsonb,
  p_exclude_self boolean DEFAULT false
) RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  table_capacity integer;
  current_bookings integer;
  remaining_seats integer;
  user_usn text;
  member_usn text;
  member_record jsonb;
  booking_id uuid;
  result json;
BEGIN
  -- Get table capacity with row lock to prevent race conditions
  SELECT capacity INTO table_capacity
  FROM public.canteen_tables
  WHERE id = p_table_id AND canteen_id = p_canteen_id
  FOR UPDATE;
  
  IF table_capacity IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Table not found');
  END IF;

  -- Calculate current bookings for this table/date/time
  SELECT COALESCE(SUM(party_size), 0) INTO current_bookings
  FROM public.bookings
  WHERE table_id = p_table_id
    AND booking_date = p_booking_date
    AND time_slot = p_time_slot
    AND status = 'confirmed';

  remaining_seats := table_capacity - current_bookings;

  -- Check capacity
  IF p_party_size > remaining_seats THEN
    RETURN json_build_object(
      'success', false, 
      'error', 'Only ' || remaining_seats || ' seats left for this table at this time.',
      'remaining', remaining_seats
    );
  END IF;

  -- Get user's USN
  SELECT usn INTO user_usn
  FROM public.profiles
  WHERE user_id = p_user_id;

  -- Check if creator already has booking in this slot (unless excluded)
  IF NOT p_exclude_self AND user_usn IS NOT NULL AND user_usn != '' THEN
    IF public.check_usn_booking_conflict(user_usn, p_booking_date, p_time_slot, p_canteen_id) THEN
      RETURN json_build_object(
        'success', false, 
        'error', 'You already have a booking in this time slot.'
      );
    END IF;
  END IF;

  -- Check USN conflicts for additional members
  FOR i IN 0..jsonb_array_length(p_additional_members) - 1 LOOP
    member_record := p_additional_members->i;
    member_usn := member_record->>'usn';
    
    IF member_usn IS NOT NULL AND member_usn != '' THEN
      IF public.check_usn_booking_conflict(member_usn, p_booking_date, p_time_slot, p_canteen_id) THEN
        RETURN json_build_object(
          'success', false, 
          'error', 'USN ' || member_usn || ' already has a booking in this time slot.'
        );
      END IF;
    END IF;
  END LOOP;

  -- Create the booking
  INSERT INTO public.bookings (
    user_id,
    canteen_id,
    table_id,
    booking_date,
    time_slot,
    party_size,
    additional_members,
    status
  ) VALUES (
    p_user_id,
    p_canteen_id,
    p_table_id,
    p_booking_date,
    p_time_slot,
    p_party_size,
    p_additional_members,
    'confirmed'
  ) RETURNING id INTO booking_id;

  -- Calculate new remaining seats
  remaining_seats := remaining_seats - p_party_size;

  -- Return success with updated counts
  RETURN json_build_object(
    'success', true,
    'booking_id', booking_id,
    'remaining_seats', remaining_seats,
    'total_capacity', table_capacity
  );
END;
$$;

-- Enable realtime for bookings table
ALTER TABLE public.bookings REPLICA IDENTITY FULL;

-- Add bookings table to realtime publication if not already added
DO $$
BEGIN
  -- Check if the table is already in the publication
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
    AND tablename = 'bookings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.bookings;
  END IF;
END $$;

-- Update the check_usn_booking_conflict function to handle additional members properly
CREATE OR REPLACE FUNCTION public.check_usn_booking_conflict(check_usn text, check_date date, check_time text, check_canteen_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  member_record jsonb;
  member_usn text;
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
  FOR member_record IN 
    SELECT jsonb_array_elements(additional_members) as member
    FROM public.bookings
    WHERE booking_date = check_date
    AND time_slot = check_time
    AND canteen_id = check_canteen_id
    AND status = 'confirmed'
    AND additional_members IS NOT NULL
    AND jsonb_array_length(additional_members) > 0
  LOOP
    member_usn := member_record.member->>'usn';
    IF member_usn = check_usn THEN
      RETURN true;
    END IF;
  END LOOP;

  RETURN false;
END;
$$;