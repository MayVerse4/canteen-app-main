-- Adjust RLS so guest users can see bookings they are added to, and add aggregate RPCs for global availability counts.

-- 1) Replace restrictive SELECT policy with permissive ones that include guest visibility
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'bookings' AND policyname = 'Users can view their own bookings'
  ) THEN
    DROP POLICY "Users can view their own bookings" ON public.bookings;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE schemaname = 'public' AND tablename = 'bookings' AND policyname = 'Users can view their own bookings '
  ) THEN
    DROP POLICY "Users can view their own bookings " ON public.bookings;
  END IF;
END $$;

-- Recreate permissive policy for user's own rows
CREATE POLICY "Users can view their own bookings"
ON public.bookings
FOR SELECT
USING (auth.uid() = user_id);

-- Additional permissive policy: allow viewing rows where the user's USN is in additional_members
CREATE POLICY "Users can view bookings where they are additional member"
ON public.bookings
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND EXISTS (
        SELECT 1
        FROM jsonb_array_elements(COALESCE(additional_members, '[]'::jsonb)) AS m
        WHERE trim(m->>'usn') <> '' AND trim(m->>'usn') = trim(p.usn)
      )
  )
);

-- 2) Aggregate RPCs to bypass RLS safely and expose only counts
CREATE OR REPLACE FUNCTION public.get_canteen_slot_totals(p_canteen_id uuid, p_booking_date date)
RETURNS TABLE(table_id uuid, time_slot text, total_booked integer, capacity integer)
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT t.id AS table_id,
         b.time_slot,
         COALESCE(SUM(b.party_size), 0) AS total_booked,
         t.capacity
  FROM public.canteen_tables t
  LEFT JOIN public.bookings b
    ON b.table_id = t.id
   AND b.booking_date = p_booking_date
   AND b.status = 'confirmed'
  WHERE t.canteen_id = p_canteen_id
  GROUP BY t.id, b.time_slot, t.capacity
  ORDER BY t.id, b.time_slot
$$;

CREATE OR REPLACE FUNCTION public.get_table_slot_totals(p_table_id uuid, p_booking_date date)
RETURNS TABLE(time_slot text, total_booked integer)
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT b.time_slot, COALESCE(SUM(b.party_size), 0) AS total_booked
  FROM public.bookings b
  WHERE b.table_id = p_table_id
    AND b.booking_date = p_booking_date
    AND b.status = 'confirmed'
  GROUP BY b.time_slot
  ORDER BY b.time_slot
$$;