-- Update profiles table to use year instead of usn
ALTER TABLE public.profiles DROP COLUMN IF EXISTS usn;
ALTER TABLE public.profiles ADD COLUMN year text;

-- Update the handle_new_user function to use year instead of usn
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, college_email, user_type, year)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'user_type', 'student'),
    COALESCE(NEW.raw_user_meta_data ->> 'year', '')
  );
  RETURN NEW;
END;
$$;