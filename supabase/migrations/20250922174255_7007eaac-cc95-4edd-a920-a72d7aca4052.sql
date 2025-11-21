-- Create addons table for canteen add-ons
CREATE TABLE public.addons (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  canteen_id UUID NOT NULL,
  name TEXT NOT NULL,
  image_url TEXT,
  price NUMERIC NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.addons ENABLE ROW LEVEL SECURITY;

-- Create policies for addons
CREATE POLICY "Everyone can view active addons" 
ON public.addons 
FOR SELECT 
USING (is_active = true);

CREATE POLICY "Staff can manage addons for their canteen" 
ON public.addons 
FOR ALL 
USING (is_staff_for_canteen(auth.uid(), canteen_id))
WITH CHECK (is_staff_for_canteen(auth.uid(), canteen_id));

-- Create order_addons table to track selected add-ons per order
CREATE TABLE public.order_addons (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID NOT NULL,
  addon_id UUID NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC NOT NULL,
  total_price NUMERIC NOT NULL
);

-- Enable Row Level Security
ALTER TABLE public.order_addons ENABLE ROW LEVEL SECURITY;

-- Create policies for order_addons
CREATE POLICY "Users can view their own order addons" 
ON public.order_addons 
FOR SELECT 
USING (EXISTS (
  SELECT 1 FROM orders o 
  WHERE o.id = order_addons.order_id 
  AND (auth.uid() = o.user_id OR is_staff_for_canteen(auth.uid(), o.canteen_id))
));

CREATE POLICY "Users can insert order addons for their own orders" 
ON public.order_addons 
FOR INSERT 
WITH CHECK (EXISTS (
  SELECT 1 FROM orders o 
  WHERE o.id = order_addons.order_id 
  AND auth.uid() = o.user_id
));

-- Add trigger for automatic timestamp updates on addons
CREATE TRIGGER update_addons_updated_at
BEFORE UPDATE ON public.addons
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add addon_subtotal column to orders table
ALTER TABLE public.orders ADD COLUMN addon_subtotal NUMERIC NOT NULL DEFAULT 0;