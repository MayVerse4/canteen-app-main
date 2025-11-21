-- Add support for multiple categories per menu item
ALTER TABLE public.menu_items ADD COLUMN IF NOT EXISTS category_ids UUID[] DEFAULT '{}';

-- Drop and recreate function to filter unavailable items
DROP FUNCTION IF EXISTS public.get_menu_items_with_details(uuid);

CREATE OR REPLACE FUNCTION public.get_menu_items_with_details(p_canteen_id uuid)
RETURNS TABLE(id uuid, name text, price numeric, image_url text, is_veg boolean, is_available boolean, ingredients text[], category_id uuid, category_name text, category_icon text, category_color text, category_ids uuid[], allergen_ids uuid[], allergen_info text, allergen_details jsonb)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
    COALESCE(mi.category_ids, '{}') as category_ids,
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
    AND mi.is_available = true
  ORDER BY fc.name, mi.name;
END;
$function$;