-- Create database tables for persistent cart system

-- 1. Carts table to store user cart sessions
CREATE TABLE public.carts (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  canteen_id uuid NOT NULL,
  coupon_code text,
  discount_amount numeric NOT NULL DEFAULT 0,
  special_requests text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(user_id, canteen_id)
);

-- 2. Cart items table to store individual items
CREATE TABLE public.cart_items (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  cart_id uuid NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  menu_item_id uuid NOT NULL,
  quantity integer NOT NULL DEFAULT 1,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(cart_id, menu_item_id)
);

-- 3. Cart addons table to store selected addons
CREATE TABLE public.cart_addons (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  cart_id uuid NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  addon_id uuid NOT NULL,
  quantity integer NOT NULL DEFAULT 1,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(cart_id, addon_id)
);

-- Enable RLS on all cart tables
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_addons ENABLE ROW LEVEL SECURITY;

-- RLS policies for carts
CREATE POLICY "Users can manage their own carts" ON public.carts
FOR ALL USING (auth.uid() = user_id);

-- RLS policies for cart_items  
CREATE POLICY "Users can manage their own cart items" ON public.cart_items
FOR ALL USING (EXISTS (
  SELECT 1 FROM public.carts c 
  WHERE c.id = cart_items.cart_id AND c.user_id = auth.uid()
));

-- RLS policies for cart_addons
CREATE POLICY "Users can manage their own cart addons" ON public.cart_addons
FOR ALL USING (EXISTS (
  SELECT 1 FROM public.carts c 
  WHERE c.id = cart_addons.cart_id AND c.user_id = auth.uid()
));

-- Triggers for updated_at
CREATE TRIGGER update_carts_updated_at
  BEFORE UPDATE ON public.carts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_cart_items_updated_at
  BEFORE UPDATE ON public.cart_items
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_cart_addons_updated_at
  BEFORE UPDATE ON public.cart_addons
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Enable Realtime for all cart tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.carts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.cart_items;
ALTER PUBLICATION supabase_realtime ADD TABLE public.cart_addons;

-- Set replica identity for realtime updates
ALTER TABLE public.carts REPLICA IDENTITY FULL;
ALTER TABLE public.cart_items REPLICA IDENTITY FULL;
ALTER TABLE public.cart_addons REPLICA IDENTITY FULL;

-- RPC function to upsert cart item
CREATE OR REPLACE FUNCTION public.upsert_cart_item(
  p_canteen_id uuid,
  p_menu_item_id uuid,
  p_quantity integer
) RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_cart_id uuid;
BEGIN
  -- Get or create cart
  INSERT INTO public.carts (user_id, canteen_id)
  VALUES (auth.uid(), p_canteen_id)
  ON CONFLICT (user_id, canteen_id) DO UPDATE SET updated_at = now()
  RETURNING id INTO v_cart_id;
  
  IF p_quantity <= 0 THEN
    -- Remove item from cart
    DELETE FROM public.cart_items 
    WHERE cart_id = v_cart_id AND menu_item_id = p_menu_item_id;
  ELSE
    -- Upsert cart item
    INSERT INTO public.cart_items (cart_id, menu_item_id, quantity)
    VALUES (v_cart_id, p_menu_item_id, p_quantity)
    ON CONFLICT (cart_id, menu_item_id) DO UPDATE SET 
      quantity = p_quantity,
      updated_at = now();
  END IF;
  
  RETURN json_build_object('success', true, 'cart_id', v_cart_id);
END;
$$;

-- RPC function to upsert cart addon
CREATE OR REPLACE FUNCTION public.upsert_cart_addon(
  p_canteen_id uuid,
  p_addon_id uuid,
  p_quantity integer
) RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_cart_id uuid;
BEGIN
  -- Get or create cart
  INSERT INTO public.carts (user_id, canteen_id)
  VALUES (auth.uid(), p_canteen_id)
  ON CONFLICT (user_id, canteen_id) DO UPDATE SET updated_at = now()
  RETURNING id INTO v_cart_id;
  
  IF p_quantity <= 0 THEN
    -- Remove addon from cart
    DELETE FROM public.cart_addons 
    WHERE cart_id = v_cart_id AND addon_id = p_addon_id;
  ELSE
    -- Upsert cart addon
    INSERT INTO public.cart_addons (cart_id, addon_id, quantity)
    VALUES (v_cart_id, p_addon_id, p_quantity)
    ON CONFLICT (cart_id, addon_id) DO UPDATE SET 
      quantity = p_quantity,
      updated_at = now();
  END IF;
  
  RETURN json_build_object('success', true, 'cart_id', v_cart_id);
END;
$$;

-- RPC function to set cart coupon and recalculate discount
CREATE OR REPLACE FUNCTION public.set_cart_coupon(
  p_canteen_id uuid,
  p_coupon_code text,
  p_items_total numeric,
  p_addons_total numeric,
  p_service_fee numeric,
  p_site_fee numeric
) RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_cart_id uuid;
  v_coupon record;
  v_total_before_discount numeric;
  v_discount_amount numeric;
  v_today date := CURRENT_DATE;
BEGIN
  -- Get or create cart
  INSERT INTO public.carts (user_id, canteen_id)
  VALUES (auth.uid(), p_canteen_id)
  ON CONFLICT (user_id, canteen_id) DO UPDATE SET updated_at = now()
  RETURNING id INTO v_cart_id;
  
  v_total_before_discount := p_items_total + p_addons_total + p_service_fee + p_site_fee;
  
  IF p_coupon_code IS NULL OR trim(p_coupon_code) = '' THEN
    -- Clear coupon
    UPDATE public.carts 
    SET coupon_code = NULL, discount_amount = 0, updated_at = now()
    WHERE id = v_cart_id;
    
    RETURN json_build_object(
      'success', true, 
      'discount_amount', 0,
      'message', 'Coupon cleared'
    );
  END IF;
  
  -- Validate coupon
  SELECT * INTO v_coupon
  FROM public.coupons
  WHERE code = trim(p_coupon_code)
    AND is_active = true
    AND (valid_from IS NULL OR valid_from <= v_today)
    AND (valid_to IS NULL OR valid_to >= v_today)
    AND (canteen_id IS NULL OR canteen_id = p_canteen_id);
  
  IF v_coupon IS NULL THEN
    RETURN json_build_object(
      'success', false,
      'error', 'Invalid or expired coupon code'
    );
  END IF;
  
  -- Check minimum order value
  IF v_total_before_discount < COALESCE(v_coupon.min_order_value, 0) THEN
    RETURN json_build_object(
      'success', false,
      'error', 'Minimum order value of ₹' || COALESCE(v_coupon.min_order_value, 0) || ' required'
    );
  END IF;
  
  -- Calculate discount
  IF v_coupon.discount_type = 'percent' THEN
    v_discount_amount := LEAST(v_total_before_discount * v_coupon.amount / 100, v_total_before_discount);
  ELSE
    v_discount_amount := LEAST(v_coupon.amount, v_total_before_discount);
  END IF;
  
  -- Update cart with coupon
  UPDATE public.carts 
  SET coupon_code = trim(p_coupon_code), 
      discount_amount = v_discount_amount,
      updated_at = now()
  WHERE id = v_cart_id;
  
  RETURN json_build_object(
    'success', true,
    'discount_amount', v_discount_amount,
    'coupon_code', trim(p_coupon_code),
    'message', 'Coupon applied successfully! You saved ₹' || v_discount_amount::text
  );
END;
$$;

-- RPC function to get complete cart details
CREATE OR REPLACE FUNCTION public.get_cart_details(p_canteen_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_cart record;
  v_items json;
  v_addons json;
BEGIN
  -- Get cart
  SELECT * INTO v_cart
  FROM public.carts
  WHERE user_id = auth.uid() AND canteen_id = p_canteen_id;
  
  IF v_cart IS NULL THEN
    RETURN json_build_object(
      'cart', null,
      'items', '[]'::json,
      'addons', '[]'::json
    );
  END IF;
  
  -- Get cart items with menu item details
  SELECT json_agg(
    json_build_object(
      'id', ci.id,
      'menu_item_id', ci.menu_item_id,
      'quantity', ci.quantity,
      'menu_item', json_build_object(
        'id', mi.id,
        'name', mi.name,
        'price', mi.price,
        'image_url', mi.image_url,
        'is_veg', mi.is_veg,
        'ingredients', mi.ingredients
      )
    )
  ) INTO v_items
  FROM public.cart_items ci
  JOIN public.menu_items mi ON mi.id = ci.menu_item_id
  WHERE ci.cart_id = v_cart.id;
  
  -- Get cart addons with addon details
  SELECT json_agg(
    json_build_object(
      'id', ca.id,
      'addon_id', ca.addon_id,
      'quantity', ca.quantity,
      'addon', json_build_object(
        'id', a.id,
        'name', a.name,
        'price', a.price,
        'image_url', a.image_url
      )
    )
  ) INTO v_addons
  FROM public.cart_addons ca
  JOIN public.addons a ON a.id = ca.addon_id
  WHERE ca.cart_id = v_cart.id;
  
  RETURN json_build_object(
    'cart', json_build_object(
      'id', v_cart.id,
      'coupon_code', v_cart.coupon_code,
      'discount_amount', v_cart.discount_amount,
      'special_requests', v_cart.special_requests,
      'updated_at', v_cart.updated_at
    ),
    'items', COALESCE(v_items, '[]'::json),
    'addons', COALESCE(v_addons, '[]'::json)
  );
END;
$$;

-- RPC function to create order from cart
CREATE OR REPLACE FUNCTION public.create_order_from_cart(p_canteen_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_cart record;
  v_order_id uuid;
  v_items_subtotal numeric := 0;
  v_addons_subtotal numeric := 0;
  v_service_fee numeric;
  v_site_fee numeric;
  v_total_amount numeric;
BEGIN
  -- Get cart
  SELECT * INTO v_cart
  FROM public.carts
  WHERE user_id = auth.uid() AND canteen_id = p_canteen_id;
  
  IF v_cart IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Cart not found');
  END IF;
  
  -- Get fees from canteen settings
  SELECT COALESCE(order_service_fee, 2), COALESCE(order_site_fee, 2)
  INTO v_service_fee, v_site_fee
  FROM public.canteen_settings
  WHERE canteen_id = p_canteen_id;
  
  IF v_service_fee IS NULL THEN
    v_service_fee := 2;
    v_site_fee := 2;
  END IF;
  
  -- Calculate subtotals
  SELECT COALESCE(SUM(ci.quantity * mi.price), 0) INTO v_items_subtotal
  FROM public.cart_items ci
  JOIN public.menu_items mi ON mi.id = ci.menu_item_id
  WHERE ci.cart_id = v_cart.id;
  
  SELECT COALESCE(SUM(ca.quantity * a.price), 0) INTO v_addons_subtotal
  FROM public.cart_addons ca
  JOIN public.addons a ON a.id = ca.addon_id
  WHERE ca.cart_id = v_cart.id;
  
  v_total_amount := v_items_subtotal + v_addons_subtotal + v_service_fee + v_site_fee - COALESCE(v_cart.discount_amount, 0);
  
  -- Create order
  INSERT INTO public.orders (
    user_id, canteen_id, items_subtotal, addon_subtotal,
    service_fee, site_fee, discount_amount, total_amount,
    status, special_requests
  ) VALUES (
    auth.uid(), p_canteen_id, v_items_subtotal, v_addons_subtotal,
    v_service_fee, v_site_fee, COALESCE(v_cart.discount_amount, 0), v_total_amount,
    'pending', v_cart.special_requests
  ) RETURNING id INTO v_order_id;
  
  -- Insert order items
  INSERT INTO public.order_items (order_id, menu_item_id, quantity, unit_price, total_price)
  SELECT v_order_id, ci.menu_item_id, ci.quantity, mi.price, ci.quantity * mi.price
  FROM public.cart_items ci
  JOIN public.menu_items mi ON mi.id = ci.menu_item_id
  WHERE ci.cart_id = v_cart.id;
  
  -- Insert order addons
  INSERT INTO public.order_addons (order_id, addon_id, quantity, unit_price, total_price)
  SELECT v_order_id, ca.addon_id, ca.quantity, a.price, ca.quantity * a.price
  FROM public.cart_addons ca
  JOIN public.addons a ON a.id = ca.addon_id
  WHERE ca.cart_id = v_cart.id;
  
  -- Clear cart
  DELETE FROM public.carts WHERE id = v_cart.id;
  
  RETURN json_build_object('success', true, 'order_id', v_order_id);
END;
$$;