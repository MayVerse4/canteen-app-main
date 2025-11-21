-- Create user profiles table for college students/teachers
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  usn TEXT, -- University Serial Number for students
  user_type TEXT NOT NULL CHECK (user_type IN ('student', 'teacher', 'canteen_manager')),
  college_email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create canteens table
CREATE TABLE public.canteens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  location TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create tables table (for physical tables in canteens)
CREATE TABLE public.canteen_tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  canteen_id UUID NOT NULL REFERENCES public.canteens(id) ON DELETE CASCADE,
  table_number TEXT NOT NULL,
  capacity INTEGER NOT NULL,
  location_detail TEXT,
  is_available BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(canteen_id, table_number)
);

-- Create bookings table
CREATE TABLE public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  canteen_id UUID NOT NULL REFERENCES public.canteens(id),
  table_id UUID NOT NULL REFERENCES public.canteen_tables(id),
  booking_date DATE NOT NULL,
  time_slot TEXT NOT NULL,
  party_size INTEGER NOT NULL,
  additional_members JSONB, -- Store details of other people in the group
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'completed')),
  special_requests TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canteens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canteen_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- RLS Policies for profiles
CREATE POLICY "Users can view their own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- RLS Policies for canteens (public read)
CREATE POLICY "Anyone can view active canteens" ON public.canteens
  FOR SELECT USING (is_active = true);

-- RLS Policies for canteen_tables (public read for available tables)
CREATE POLICY "Anyone can view available tables" ON public.canteen_tables
  FOR SELECT USING (is_available = true);

-- RLS Policies for bookings
CREATE POLICY "Users can view their own bookings" ON public.bookings
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own bookings" ON public.bookings
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own bookings" ON public.bookings
  FOR UPDATE USING (auth.uid() = user_id);

-- Insert sample canteens
INSERT INTO public.canteens (name, location, description) VALUES
('Kappi Kuteera', 'Near Basketball Court', 'Traditional South Indian cuisine and snacks in a cozy setting'),
('Foodcourt', 'Lab Block, First Floor', 'Multi-cuisine food court with variety of options');

-- Insert sample tables for Kappi Kuteera
INSERT INTO public.canteen_tables (canteen_id, table_number, capacity, location_detail) 
SELECT 
  c.id,
  'KK' || i::text,
  CASE 
    WHEN i <= 4 THEN 4
    WHEN i <= 6 THEN 6
    ELSE 2
  END,
  CASE 
    WHEN i <= 2 THEN 'Window Side'
    WHEN i <= 4 THEN 'Center Area'
    ELSE 'Corner Section'
  END
FROM public.canteens c, generate_series(1, 8) i
WHERE c.name = 'Kappi Kuteera';

-- Insert sample tables for Foodcourt
INSERT INTO public.canteen_tables (canteen_id, table_number, capacity, location_detail)
SELECT 
  c.id,
  'FC' || i::text,
  CASE 
    WHEN i <= 3 THEN 6
    WHEN i <= 6 THEN 4
    ELSE 2
  END,
  CASE 
    WHEN i <= 3 THEN 'Main Hall'
    WHEN i <= 6 THEN 'Side Section'
    ELSE 'Express Counter'
  END
FROM public.canteens c, generate_series(1, 10) i
WHERE c.name = 'Foodcourt';

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_bookings_updated_at
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to handle new user registration
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for automatic profile creation
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();