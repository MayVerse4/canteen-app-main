-- Create staff_profiles table for separate staff authentication
CREATE TABLE public.staff_profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  email TEXT NOT NULL,
  canteen_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on staff_profiles
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;

-- RLS policies for staff_profiles
CREATE POLICY "Staff can view their own profile"
ON public.staff_profiles
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Staff can insert their own profile"
ON public.staff_profiles
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Staff can update their own profile"
ON public.staff_profiles
FOR UPDATE
USING (auth.uid() = user_id);

-- Function to check if staff exists in staff_profiles table
CREATE OR REPLACE FUNCTION public.staff_exists_in_staff_profiles(p_email text, p_canteen_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_profiles
    WHERE lower(email) = lower(p_email)
      AND canteen_id = p_canteen_id
  );
$function$;

-- Function to check staff limit (maximum 4 staff profiles)
CREATE OR REPLACE FUNCTION public.check_staff_limit()
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT (SELECT COUNT(*) FROM public.staff_profiles) < 4;
$function$;

-- Updated is_staff_for_canteen function to use staff_profiles table
CREATE OR REPLACE FUNCTION public.is_staff_for_canteen_v2(_user_id uuid, _canteen_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_profiles sp
    WHERE sp.user_id = _user_id
      AND sp.canteen_id = _canteen_id
  );
$function$;

-- Trigger function to enforce staff limit
CREATE OR REPLACE FUNCTION public.enforce_staff_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF (SELECT COUNT(*) FROM public.staff_profiles) >= 4 THEN
    RAISE EXCEPTION 'Maximum staff limit (4) reached. Cannot create more staff accounts.';
  END IF;
  RETURN NEW;
END;
$function$;

-- Trigger to enforce staff limit on insertion
CREATE TRIGGER enforce_staff_limit_trigger
  BEFORE INSERT ON public.staff_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_staff_limit();

-- Update trigger for staff_profiles updated_at
CREATE TRIGGER update_staff_profiles_updated_at
  BEFORE UPDATE ON public.staff_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();