-- Fix visibility: replace restrictive ANDed SELECT policies with a single permissive OR policy
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view bookings where they are additional member" ON public.bookings;
DROP POLICY IF EXISTS "Users can view their own bookings" ON public.bookings;

CREATE POLICY "Users can view own or as guest"
ON public.bookings
FOR SELECT
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.user_id = auth.uid()
      AND EXISTS (
        SELECT 1
        FROM jsonb_array_elements(COALESCE(bookings.additional_members, '[]'::jsonb)) m(value)
        WHERE TRIM(BOTH FROM (m.value ->> 'usn')) <> ''
          AND TRIM(BOTH FROM (m.value ->> 'usn')) = TRIM(BOTH FROM p.usn)
      )
  )
);

-- Ensure profiles are created for all new users automatically
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill profiles for existing users missing a profile
INSERT INTO public.profiles (user_id, full_name, college_email, user_type, usn)
SELECT u.id,
       COALESCE(u.raw_user_meta_data ->> 'full_name', ''),
       COALESCE(u.email, ''),
       COALESCE(u.raw_user_meta_data ->> 'user_type', 'student'),
       COALESCE(u.raw_user_meta_data ->> 'usn', '')
FROM auth.users u
LEFT JOIN public.profiles p ON p.user_id = u.id
WHERE p.user_id IS NULL;

-- Ensure uniqueness on profiles.user_id so queries using .single() are reliable
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'profiles_user_id_unique'
  ) THEN
    ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_user_id_unique UNIQUE (user_id);
  END IF;
END$$;