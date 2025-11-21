-- 1) Extend menu_items for ingredients and veg flag
ALTER TABLE public.menu_items
  ADD COLUMN IF NOT EXISTS is_veg boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS ingredients text[] NOT NULL DEFAULT '{}';

-- 2) Orders: special requests and triggers
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS special_requests text;

-- Attach BEFORE INSERT trigger to assign token numbers
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'tr_orders_assign_token'
  ) THEN
    CREATE TRIGGER tr_orders_assign_token
    BEFORE INSERT ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.assign_order_token();
  END IF;
END $$;

-- Attach BEFORE UPDATE trigger to restrict user updates
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'tr_orders_restrict_user_update'
  ) THEN
    CREATE TRIGGER tr_orders_restrict_user_update
    BEFORE UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.restrict_user_order_update();
  END IF;
END $$;

-- 3) Ensure storage bucket for menu images exists and policies
INSERT INTO storage.buckets (id, name, public)
VALUES ('menu-images', 'menu-images', true)
ON CONFLICT (id) DO NOTHING;

-- Public read for menu images
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE polname = 'Menu images are publicly accessible'
      AND tablename = 'objects' AND schemaname = 'storage'
  ) THEN
    CREATE POLICY "Menu images are publicly accessible"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'menu-images');
  END IF;
END $$;

-- Staff can upload/update menu images under folder {canteen_id}/...
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE polname = 'Staff can upload menu images'
      AND tablename = 'objects' AND schemaname = 'storage'
  ) THEN
    CREATE POLICY "Staff can upload menu images"
    ON storage.objects FOR INSERT
    WITH CHECK (
      bucket_id = 'menu-images'
      AND public.is_staff_for_canteen(auth.uid(), ((storage.foldername(name))[1])::uuid)
    );
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE polname = 'Staff can update menu images'
      AND tablename = 'objects' AND schemaname = 'storage'
  ) THEN
    CREATE POLICY "Staff can update menu images"
    ON storage.objects FOR UPDATE
    USING (
      bucket_id = 'menu-images'
      AND public.is_staff_for_canteen(auth.uid(), ((storage.foldername(name))[1])::uuid)
    )
    WITH CHECK (
      bucket_id = 'menu-images'
      AND public.is_staff_for_canteen(auth.uid(), ((storage.foldername(name))[1])::uuid)
    );
  END IF;
END $$;

-- 4) Staff access codes: seed defaults for two canteens by name
-- Ensure a row exists for each canteen first
INSERT INTO public.canteen_staff_codes (canteen_id, code_hash)
SELECT c.id, extensions.crypt('TEMP-DEFAULT', extensions.gen_salt('bf'))
FROM public.canteens c
LEFT JOIN public.canteen_staff_codes s ON s.canteen_id = c.id
WHERE s.canteen_id IS NULL;

-- Update by canteen name to requested defaults
UPDATE public.canteen_staff_codes s
SET code_hash = extensions.crypt('FOODCOURT-2025', extensions.gen_salt('bf')),
    updated_at = now()
WHERE s.canteen_id IN (
  SELECT id FROM public.canteens WHERE lower(name) = 'food court'
);

UPDATE public.canteen_staff_codes s
SET code_hash = extensions.crypt('KAPPI-2025', extensions.gen_salt('bf')),
    updated_at = now()
WHERE s.canteen_id IN (
  SELECT id FROM public.canteens WHERE lower(name) = 'kappi kuteera'
);

-- 5) Upsert canteen_settings with service fee 2 and site fee 3
INSERT INTO public.canteen_settings (canteen_id, vote_threshold, order_service_fee, order_site_fee)
SELECT id, 30, 2, 3 FROM public.canteens
ON CONFLICT (canteen_id) DO UPDATE
SET order_service_fee = EXCLUDED.order_service_fee,
    order_site_fee = EXCLUDED.order_site_fee;

-- 6) RPC to allow staff to change their own canteen's access code
CREATE OR REPLACE FUNCTION public.update_staff_code(p_canteen_id uuid, p_new_code text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public, extensions'
AS $$
BEGIN
  IF NOT public.is_staff_for_canteen(auth.uid(), p_canteen_id) THEN
    RETURN json_build_object('success', false, 'error', 'Not authorized');
  END IF;

  UPDATE public.canteen_staff_codes
  SET code_hash = extensions.crypt(p_new_code, extensions.gen_salt('bf')),
      updated_at = now()
  WHERE canteen_id = p_canteen_id;

  IF NOT FOUND THEN
    INSERT INTO public.canteen_staff_codes (canteen_id, code_hash)
    VALUES (p_canteen_id, extensions.crypt(p_new_code, extensions.gen_salt('bf')));
  END IF;

  RETURN json_build_object('success', true);
END;
$$;