-- Drop all existing versions of the function to avoid conflicts
DROP FUNCTION IF EXISTS public.create_booking_atomic(uuid, uuid, uuid, date, text, integer, jsonb, boolean);
DROP FUNCTION IF EXISTS public.create_booking_atomic(uuid, uuid, uuid, date, text, integer, text, boolean);

-- Create a single, clean version of the function
CREATE OR REPLACE FUNCTION public.create_booking_atomic(
  p_user_id uuid,
  p_canteen_id uuid,
  p_table_id uuid,
  p_booking_date date,
  p_time_slot text,
  p_party_size integer,
  p_additional_members text DEFAULT '[]',
  p_exclude_self boolean DEFAULT false
)
RETURNS json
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
  parsed_members jsonb;
BEGIN
  -- Parse the additional_members JSON string safely
  BEGIN
    parsed_members := p_additional_members::jsonb;
  EXCEPTION WHEN OTHERS THEN
    RETURN json_build_object('success', false, 'error', 'Invalid additional members format');
  END;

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
  IF NOT p_exclude_self AND user_usn IS NOT NULL AND trim(user_usn) != '' THEN
    IF public.check_usn_booking_conflict(trim(user_usn), p_booking_date, p_time_slot, p_canteen_id) THEN
      RETURN json_build_object(
        'success', false, 
        'error', 'You already have a booking in this time slot.'
      );
    END IF;
  END IF;

  -- Check USN conflicts for additional members
  IF jsonb_array_length(parsed_members) > 0 THEN
    FOR i IN 0..jsonb_array_length(parsed_members) - 1 LOOP
      member_record := parsed_members->i;
      member_usn := trim(member_record->>'usn');
      
      IF member_usn IS NOT NULL AND member_usn != '' THEN
        IF public.check_usn_booking_conflict(member_usn, p_booking_date, p_time_slot, p_canteen_id) THEN
          RETURN json_build_object(
            'success', false, 
            'error', 'USN ' || member_usn || ' already has a booking in this time slot.'
          );
        END IF;
      END IF;
    END LOOP;
  END IF;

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
    parsed_members,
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