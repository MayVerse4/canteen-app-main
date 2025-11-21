-- 0) Ensure pgcrypto for secure code hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1) Harden signup profile creation: force user_type='student' always
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, college_email, user_type, usn)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.email, ''),
    'student', -- Enforce safe default to satisfy profiles_user_type_check
    COALESCE(NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data ->> 'usn','')), ''), '')
  );
  RETURN NEW;
END;
$$;

-- 2) Restrict sensitive profile updates by the owner and make USN immutable once set
CREATE OR REPLACE FUNCTION public.profiles_restrict_sensitive_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  -- Only apply restrictions for the owner editing their own profile
  IF auth.uid() = NEW.user_id THEN
    -- Block changing role or canteen link by the owner
    IF NEW.user_type <> OLD.user_type OR COALESCE(NEW.canteen_id::text,'') <> COALESCE(OLD.canteen_id::text,'') THEN
      RAISE EXCEPTION 'Not allowed to change role or canteen link';
    END IF;

    -- Make USN immutable after it's set to a non-empty value
    IF TRIM(COALESCE(OLD.usn,'')) <> '' AND NEW.usn <> OLD.usn THEN
      RAISE EXCEPTION 'USN cannot be changed once set';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_restrict_sensitive_update ON public.profiles;
CREATE TRIGGER trg_profiles_restrict_sensitive_update
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.profiles_restrict_sensitive_update();

-- 3) Enforce caller identity in create_booking_atomic to prevent impersonation
CREATE OR REPLACE FUNCTION public.create_booking_atomic(
  p_user_id uuid,
  p_canteen_id uuid,
  p_table_id uuid,
  p_booking_date date,
  p_time_slot text,
  p_party_size integer,
  p_additional_members text DEFAULT '[]'::text,
  p_exclude_self boolean DEFAULT false
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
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
  -- Enforce that the caller is creating a booking for themselves
  IF p_user_id IS NULL OR p_user_id <> auth.uid() THEN
    RETURN json_build_object('success', false, 'error', 'Invalid user context');
  END IF;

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

  -- Check if creator already has booking in this slot across ANY canteen (unless excluded)
  IF NOT p_exclude_self AND user_usn IS NOT NULL AND trim(user_usn) != '' THEN
    IF public.check_usn_booking_conflict(trim(user_usn), p_booking_date, p_time_slot) THEN
      RETURN json_build_object(
        'success', false, 
        'error', 'You already have a booking in this time slot across all canteens.'
      );
    END IF;
  END IF;

  -- Check USN conflicts for additional members across ANY canteen
  IF jsonb_array_length(parsed_members) > 0 THEN
    FOR i IN 0..jsonb_array_length(parsed_members) - 1 LOOP
      member_record := parsed_members->i;
      member_usn := trim(member_record->>'usn');
      
      IF member_usn IS NOT NULL AND member_usn != '' THEN
        IF public.check_usn_booking_conflict(member_usn, p_booking_date, p_time_slot) THEN
          RETURN json_build_object(
            'success', false, 
            'error', 'USN ' || member_usn || ' already has a booking in this time slot across all canteens.'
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
$function$;

-- 4) Attach secure order triggers (assignment, restriction, timestamps)
DROP TRIGGER IF EXISTS trg_orders_assign_token ON public.orders;
CREATE TRIGGER trg_orders_assign_token
BEFORE INSERT ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.assign_order_token();

DROP TRIGGER IF EXISTS trg_orders_restrict_update ON public.orders;
CREATE TRIGGER trg_orders_restrict_update
BEFORE UPDATE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.restrict_user_order_update();

DROP TRIGGER IF EXISTS trg_orders_set_updated_at ON public.orders;
CREATE TRIGGER trg_orders_set_updated_at
BEFORE UPDATE ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Ensure ON CONFLICT target exists for order_tokens used by assign_order_token()
DO $$ BEGIN
  ALTER TABLE public.order_tokens
  ADD CONSTRAINT order_tokens_unique UNIQUE (canteen_id, token_date);
EXCEPTION WHEN duplicate_object THEN NULL; WHEN duplicate_table THEN NULL; END $$;

-- 5) Backend-only staff onboarding using hashed codes
CREATE TABLE IF NOT EXISTS public.canteen_staff_codes (
  canteen_id uuid PRIMARY KEY,
  code_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.canteen_staff_codes ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "No direct access to canteen_staff_codes"
  ON public.canteen_staff_codes
  FOR ALL
  USING (false)
  WITH CHECK (false);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DROP TRIGGER IF EXISTS trg_canteen_staff_codes_set_updated_at ON public.canteen_staff_codes;
CREATE TRIGGER trg_canteen_staff_codes_set_updated_at
BEFORE UPDATE ON public.canteen_staff_codes
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.staff_onboard(p_canteen_id uuid, p_code text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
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

  IF crypt(p_code, stored_hash) <> stored_hash THEN
    RETURN json_build_object('success', false, 'error', 'Invalid code');
  END IF;

  UPDATE public.profiles
  SET user_type = 'staff',
      canteen_id = p_canteen_id,
      updated_at = now()
  WHERE user_id = auth.uid();

  RETURN json_build_object('success', true);
END;
$$;

-- 6) Restrict execution of maintenance functions to service roles only
REVOKE ALL ON FUNCTION public.cleanup_old_bookings() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_booking_statuses() FROM PUBLIC, anon, authenticated;

-- 7) Secure avatar storage policies
DO $$ BEGIN
  CREATE POLICY "Avatar images are publicly accessible"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'avatars');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Users can upload their own avatar"
  ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Users can update their own avatar"
  ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1])
  WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Users can delete their own avatar"
  ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
