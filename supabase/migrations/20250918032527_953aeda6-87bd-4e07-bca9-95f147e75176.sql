-- Create food categories table
CREATE TABLE public.food_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT,
  color TEXT DEFAULT '#6B7280',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create allergens table
CREATE TABLE public.allergens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  icon TEXT,
  color TEXT DEFAULT '#EF4444',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add new columns to menu_items table
ALTER TABLE public.menu_items 
ADD COLUMN category_id UUID REFERENCES public.food_categories(id),
ADD COLUMN allergen_ids UUID[] DEFAULT '{}',
ADD COLUMN allergen_info TEXT DEFAULT '';

-- Create indexes for better performance
CREATE INDEX idx_menu_items_category_id ON public.menu_items(category_id);
CREATE INDEX idx_menu_items_allergen_ids ON public.menu_items USING GIN(allergen_ids);

-- Enable RLS on new tables
ALTER TABLE public.food_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.allergens ENABLE ROW LEVEL SECURITY;

-- RLS policies for food_categories
CREATE POLICY "Everyone can view active categories" 
ON public.food_categories FOR SELECT 
USING (is_active = true);

CREATE POLICY "Staff can manage categories" 
ON public.food_categories FOR ALL 
USING (EXISTS (
  SELECT 1 FROM public.staff_profiles sp 
  WHERE sp.user_id = auth.uid()
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.staff_profiles sp 
  WHERE sp.user_id = auth.uid()
));

-- RLS policies for allergens
CREATE POLICY "Everyone can view active allergens" 
ON public.allergens FOR SELECT 
USING (is_active = true);

CREATE POLICY "Staff can manage allergens" 
ON public.allergens FOR ALL 
USING (EXISTS (
  SELECT 1 FROM public.staff_profiles sp 
  WHERE sp.user_id = auth.uid()
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.staff_profiles sp 
  WHERE sp.user_id = auth.uid()
));

-- Insert default food categories
INSERT INTO public.food_categories (name, description, icon, color) VALUES
('Beverages', 'Drinks, juices, coffee, tea', '🥤', '#3B82F6'),
('Fast Food', 'Quick service items', '🍔', '#EF4444'),
('Breakfast', 'Morning meal items', '🌅', '#F59E0B'),
('Lunch', 'Midday meal items', '🍽️', '#10B981'),
('Healthy', 'Nutritious and light options', '🥗', '#22C55E'),
('Protein+', 'High protein items', '💪', '#8B5CF6'),
('Combos', 'Combination meals', '🍱', '#EC4899'),
('Snacks', 'Light bites and appetizers', '🍿', '#F97316');

-- Insert default allergens
INSERT INTO public.allergens (name, description, icon, color) VALUES
('Nuts', 'Tree nuts and peanuts', '🥜', '#92400E'),
('Dairy', 'Milk and milk products', '🥛', '#1E40AF'),
('Gluten', 'Wheat, barley, rye', '🌾', '#CA8A04'),
('Eggs', 'Chicken eggs', '🥚', '#FBBF24'),
('Soy', 'Soybeans and soy products', '🫘', '#16A34A'),
('Shellfish', 'Crabs, shrimp, lobster', '🦐', '#DC2626'),
('Fish', 'All fish varieties', '🐟', '#0EA5E9'),
('Sesame', 'Sesame seeds and oil', '🌱', '#65A30D');

-- Create trigger for updating timestamps
CREATE TRIGGER update_food_categories_updated_at
  BEFORE UPDATE ON public.food_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_allergens_updated_at
  BEFORE UPDATE ON public.allergens
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to get menu items with category and allergen details
CREATE OR REPLACE FUNCTION public.get_menu_items_with_details(p_canteen_id UUID)
RETURNS TABLE(
  id UUID,
  name TEXT,
  price NUMERIC,
  image_url TEXT,
  is_veg BOOLEAN,
  is_available BOOLEAN,
  ingredients TEXT[],
  category_id UUID,
  category_name TEXT,
  category_icon TEXT,
  category_color TEXT,
  allergen_ids UUID[],
  allergen_info TEXT,
  allergen_details JSONB
) 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    mi.id,
    mi.name,
    mi.price,
    mi.image_url,
    mi.is_veg,
    mi.is_available,
    mi.ingredients,
    mi.category_id,
    fc.name as category_name,
    fc.icon as category_icon,
    fc.color as category_color,
    mi.allergen_ids,
    mi.allergen_info,
    COALESCE(
      (SELECT jsonb_agg(
        jsonb_build_object(
          'id', a.id,
          'name', a.name,
          'icon', a.icon,
          'color', a.color
        )
      )
      FROM public.allergens a 
      WHERE a.id = ANY(mi.allergen_ids) AND a.is_active = true),
      '[]'::jsonb
    ) as allergen_details
  FROM public.menu_items mi
  LEFT JOIN public.food_categories fc ON mi.category_id = fc.id
  WHERE mi.canteen_id = p_canteen_id
  ORDER BY fc.name, mi.name;
END;
$$;