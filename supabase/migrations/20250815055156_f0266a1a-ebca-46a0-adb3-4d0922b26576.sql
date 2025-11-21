-- Create profiles table for user information
CREATE TABLE public.profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  full_name TEXT,
  email TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create canteens table
CREATE TABLE public.canteens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  image_url TEXT,
  description TEXT,
  location TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create staff_profiles table
CREATE TABLE public.staff_profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  canteen_id UUID NOT NULL REFERENCES public.canteens(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create canteen_settings table
CREATE TABLE public.canteen_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  canteen_id UUID NOT NULL REFERENCES public.canteens(id) ON DELETE CASCADE UNIQUE,
  voting_threshold INTEGER DEFAULT 30,
  voting_message TEXT DEFAULT 'Vote for tomorrow''s menu!',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create tables table for table management
CREATE TABLE public.tables (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  canteen_id UUID NOT NULL REFERENCES public.canteens(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 4,
  location TEXT,
  available BOOLEAN DEFAULT true,
  next_available TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create bookings table
CREATE TABLE public.bookings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  table_id UUID NOT NULL REFERENCES public.tables(id) ON DELETE CASCADE,
  canteen_id UUID NOT NULL REFERENCES public.canteens(id) ON DELETE CASCADE,
  booking_date DATE NOT NULL,
  time_slot TEXT NOT NULL,
  party_size INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'confirmed',
  token_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create menu_items table
CREATE TABLE public.menu_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  canteen_id UUID NOT NULL REFERENCES public.canteens(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  image_url TEXT,
  price DECIMAL(10,2) NOT NULL,
  available BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create voting_items table
CREATE TABLE public.voting_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  canteen_id UUID NOT NULL REFERENCES public.canteens(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  image_url TEXT,
  price DECIMAL(10,2) NOT NULL,
  vote_count INTEGER DEFAULT 0,
  active BOOLEAN DEFAULT true,
  voting_date DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create vote_tracking table
CREATE TABLE public.vote_tracking (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  voting_item_id UUID NOT NULL REFERENCES public.voting_items(id) ON DELETE CASCADE,
  canteen_id UUID NOT NULL REFERENCES public.canteens(id) ON DELETE CASCADE,
  voting_date DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, voting_item_id, voting_date)
);

-- Create orders table
CREATE TABLE public.orders (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  canteen_id UUID NOT NULL REFERENCES public.canteens(id) ON DELETE CASCADE,
  total_amount DECIMAL(10,2) NOT NULL,
  service_charge DECIMAL(10,2) DEFAULT 2.00,
  status TEXT NOT NULL DEFAULT 'pending',
  token_id TEXT UNIQUE,
  payment_status TEXT DEFAULT 'pending',
  coupon_code TEXT,
  discount_amount DECIMAL(10,2) DEFAULT 0.00,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create order_items table
CREATE TABLE public.order_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 1,
  price_per_item DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create coupons table
CREATE TABLE public.coupons (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  discount_type TEXT NOT NULL DEFAULT 'percentage', -- percentage or fixed
  discount_value DECIMAL(10,2) NOT NULL,
  min_order_amount DECIMAL(10,2) DEFAULT 0.00,
  max_discount_amount DECIMAL(10,2),
  active BOOLEAN DEFAULT true,
  valid_from DATE DEFAULT CURRENT_DATE,
  valid_until DATE,
  usage_limit INTEGER,
  usage_count INTEGER DEFAULT 0,
  canteen_id UUID REFERENCES public.canteens(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create feedbacks table
CREATE TABLE public.feedbacks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canteens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.canteen_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voting_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vote_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedbacks ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for profiles
CREATE POLICY "Users can view their own profile" ON public.profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Create RLS policies for canteens (public read access)
CREATE POLICY "Anyone can view canteens" ON public.canteens FOR SELECT USING (true);
CREATE POLICY "Only staff can modify canteens" ON public.canteens FOR ALL USING (
  EXISTS (SELECT 1 FROM public.staff_profiles WHERE user_id = auth.uid())
);

-- Create RLS policies for staff_profiles
CREATE POLICY "Staff can view their own profile" ON public.staff_profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Staff can update their own profile" ON public.staff_profiles FOR UPDATE USING (auth.uid() = user_id);

-- Create RLS policies for canteen_settings
CREATE POLICY "Anyone can view canteen settings" ON public.canteen_settings FOR SELECT USING (true);
CREATE POLICY "Staff can modify settings for their canteen" ON public.canteen_settings FOR ALL USING (
  EXISTS (SELECT 1 FROM public.staff_profiles WHERE user_id = auth.uid() AND canteen_id = canteen_settings.canteen_id)
);

-- Create RLS policies for tables
CREATE POLICY "Anyone can view tables" ON public.tables FOR SELECT USING (true);
CREATE POLICY "Staff can modify tables for their canteen" ON public.tables FOR ALL USING (
  EXISTS (SELECT 1 FROM public.staff_profiles WHERE user_id = auth.uid() AND canteen_id = tables.canteen_id)
);

-- Create RLS policies for bookings
CREATE POLICY "Users can view their own bookings" ON public.bookings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own bookings" ON public.bookings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own bookings" ON public.bookings FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Staff can view all bookings for their canteen" ON public.bookings FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.staff_profiles WHERE user_id = auth.uid() AND canteen_id = bookings.canteen_id)
);
CREATE POLICY "Staff can update bookings for their canteen" ON public.bookings FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.staff_profiles WHERE user_id = auth.uid() AND canteen_id = bookings.canteen_id)
);

-- Create RLS policies for menu_items
CREATE POLICY "Anyone can view menu items" ON public.menu_items FOR SELECT USING (true);
CREATE POLICY "Staff can modify menu items for their canteen" ON public.menu_items FOR ALL USING (
  EXISTS (SELECT 1 FROM public.staff_profiles WHERE user_id = auth.uid() AND canteen_id = menu_items.canteen_id)
);

-- Create RLS policies for voting_items
CREATE POLICY "Anyone can view voting items" ON public.voting_items FOR SELECT USING (true);
CREATE POLICY "Staff can modify voting items for their canteen" ON public.voting_items FOR ALL USING (
  EXISTS (SELECT 1 FROM public.staff_profiles WHERE user_id = auth.uid() AND canteen_id = voting_items.canteen_id)
);

-- Create RLS policies for vote_tracking
CREATE POLICY "Users can view their own votes" ON public.vote_tracking FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own votes" ON public.vote_tracking FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Staff can view votes for their canteen" ON public.vote_tracking FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.staff_profiles WHERE user_id = auth.uid() AND canteen_id = vote_tracking.canteen_id)
);

-- Create RLS policies for orders
CREATE POLICY "Users can view their own orders" ON public.orders FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own orders" ON public.orders FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own orders" ON public.orders FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Staff can view orders for their canteen" ON public.orders FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.staff_profiles WHERE user_id = auth.uid() AND canteen_id = orders.canteen_id)
);
CREATE POLICY "Staff can update orders for their canteen" ON public.orders FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.staff_profiles WHERE user_id = auth.uid() AND canteen_id = orders.canteen_id)
);

-- Create RLS policies for order_items
CREATE POLICY "Users can view their own order items" ON public.order_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.orders WHERE id = order_items.order_id AND user_id = auth.uid())
);
CREATE POLICY "Users can create their own order items" ON public.order_items FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.orders WHERE id = order_items.order_id AND user_id = auth.uid())
);
CREATE POLICY "Staff can view order items for their canteen" ON public.order_items FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.orders o
    JOIN public.staff_profiles sp ON sp.canteen_id = o.canteen_id
    WHERE o.id = order_items.order_id AND sp.user_id = auth.uid()
  )
);

-- Create RLS policies for coupons
CREATE POLICY "Anyone can view active coupons" ON public.coupons FOR SELECT USING (active = true);
CREATE POLICY "Staff can modify coupons for their canteen" ON public.coupons FOR ALL USING (
  EXISTS (SELECT 1 FROM public.staff_profiles WHERE user_id = auth.uid() AND canteen_id = coupons.canteen_id)
);

-- Create RLS policies for feedbacks
CREATE POLICY "Users can create feedback" ON public.feedbacks FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can view their own feedback" ON public.feedbacks FOR SELECT USING (auth.uid() = user_id);

-- Create function to update updated_at column
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_canteens_updated_at BEFORE UPDATE ON public.canteens FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_staff_profiles_updated_at BEFORE UPDATE ON public.staff_profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_canteen_settings_updated_at BEFORE UPDATE ON public.canteen_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_tables_updated_at BEFORE UPDATE ON public.tables FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_bookings_updated_at BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_menu_items_updated_at BEFORE UPDATE ON public.menu_items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_voting_items_updated_at BEFORE UPDATE ON public.voting_items FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_coupons_updated_at BEFORE UPDATE ON public.coupons FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to handle new user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger for new user signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Create function to generate token IDs
CREATE OR REPLACE FUNCTION public.generate_token_id()
RETURNS TEXT AS $$
BEGIN
  RETURN 'TKN-' || UPPER(SUBSTRING(gen_random_uuid()::text, 1, 8));
END;
$$ LANGUAGE plpgsql;

-- Create function to auto-conclude voting
CREATE OR REPLACE FUNCTION public.check_auto_conclude_voting()
RETURNS void AS $$
DECLARE
  canteen_record RECORD;
  voting_record RECORD;
BEGIN
  -- Loop through each canteen
  FOR canteen_record IN SELECT id, name FROM public.canteens LOOP
    -- Check if there are voting items for today that haven't been concluded
    IF EXISTS (
      SELECT 1 FROM public.voting_items 
      WHERE canteen_id = canteen_record.id 
      AND voting_date = CURRENT_DATE 
      AND active = true
    ) THEN
      -- Update vote counts and conclude voting for items that meet threshold
      FOR voting_record IN 
        SELECT vi.id, vi.name, vi.vote_count, cs.voting_threshold
        FROM public.voting_items vi
        JOIN public.canteen_settings cs ON vi.canteen_id = cs.canteen_id
        WHERE vi.canteen_id = canteen_record.id 
        AND vi.voting_date = CURRENT_DATE 
        AND vi.active = true
      LOOP
        -- If vote count meets or exceeds threshold, mark as concluded
        IF voting_record.vote_count >= voting_record.voting_threshold THEN
          UPDATE public.voting_items 
          SET active = false 
          WHERE id = voting_record.id;
        END IF;
      END LOOP;
    END IF;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Insert some sample data
INSERT INTO public.canteens (name, image_url, description, location) VALUES
('Main Canteen', '/assets/canteen-hero.jpg', 'Our main dining facility serving fresh meals daily', 'Ground Floor, Main Building'),
('Food Court', '/assets/foodcourt.jpg', 'Quick bites and snacks available all day', 'First Floor, Student Center'),
('Kappi Kuteera', '/assets/kappi-kuteera.jpg', 'Coffee and light refreshments', 'Library Building');

-- Insert default canteen settings
INSERT INTO public.canteen_settings (canteen_id, voting_threshold, voting_message)
SELECT id, 30, 'Vote for tomorrow''s menu!' FROM public.canteens;