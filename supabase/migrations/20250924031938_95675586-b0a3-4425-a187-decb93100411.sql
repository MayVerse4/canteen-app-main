-- Fix the set_cart_coupon function to calculate totals server-side when they are passed as 0
CREATE OR REPLACE FUNCTION public.set_cart_coupon(p_canteen_id uuid, p_coupon_code text, p_items_total numeric, p_addons_total numeric, p_service_fee numeric, p_site_fee numeric)
 RETURNS json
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
  v_calculated_items_total numeric;
  v_calculated_addons_total numeric;
  v_calculated_service_fee numeric;
  v_calculated_site_fee numeric;
BEGIN
  -- Get or create cart
  INSERT INTO public.carts (user_id, canteen_id)
  VALUES (auth.uid(), p_canteen_id)
  ON CONFLICT (user_id, canteen_id) DO UPDATE SET updated_at = now()
  RETURNING id INTO v_cart_id;
  
  -- Calculate totals server-side if passed as 0
  IF p_items_total = 0 THEN
    SELECT COALESCE(SUM(ci.quantity * mi.price), 0) INTO v_calculated_items_total
    FROM public.cart_items ci
    JOIN public.menu_items mi ON mi.id = ci.menu_item_id
    WHERE ci.cart_id = v_cart_id;
  ELSE
    v_calculated_items_total := p_items_total;
  END IF;
  
  IF p_addons_total = 0 THEN
    SELECT COALESCE(SUM(ca.quantity * a.price), 0) INTO v_calculated_addons_total
    FROM public.cart_addons ca
    JOIN public.addons a ON a.id = ca.addon_id
    WHERE ca.cart_id = v_cart_id;
  ELSE
    v_calculated_addons_total := p_addons_total;
  END IF;
  
  -- Get fees from canteen settings if passed as 0
  IF p_service_fee = 0 OR p_site_fee = 0 THEN
    SELECT 
      COALESCE(order_service_fee, 2),
      COALESCE(order_site_fee, 2)
    INTO v_calculated_service_fee, v_calculated_site_fee
    FROM public.canteen_settings
    WHERE canteen_id = p_canteen_id;
    
    IF v_calculated_service_fee IS NULL THEN
      v_calculated_service_fee := 2;
      v_calculated_site_fee := 2;
    END IF;
  ELSE
    v_calculated_service_fee := p_service_fee;
    v_calculated_site_fee := p_site_fee;
  END IF;
  
  v_total_before_discount := v_calculated_items_total + v_calculated_addons_total + v_calculated_service_fee + v_calculated_site_fee;
  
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
  
  -- Check minimum order value using calculated totals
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