-- Retry: fix policy existence checks
-- 1) Extend menu_items and orders columns (idempotent)
ALTER TABLE public.menu_items
  ADD COLUMN IF NOT EXISTS is_veg boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS ingredients text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS special_requests text;

-- Triggers on orders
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

-- 2) Storage bucket and policies
INSERT INTO storage.buckets (id, name, public)
VALUES ('menu-images', 'menu-images', true)
ON CONFLICT (id) DO NOTHING;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Menu images are publicly accessible'
      AND tablename = 'objects' AND schemaname = 'storage'
  ) THEN
    CREATE POLICY "Menu images are publicly accessible"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'menu-images');
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Staff can upload menu images'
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
    SELECT 1 FROM pg_policies WHERE policyname = 'Staff can update menu images'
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

-- 3) Staff codes seeding and settings upsert
INSERT INTO public.canteen_staff_codes (canteen_id, code_hash)
SELECT c.id, extensions.crypt('TEMP-DEFAULT', extensions.gen_salt('bf'))
FROM public.canteens c
LEFT JOIN public.canteen_staff_codes s ON s.canteen_id = c.id
WHERE s.canteen_id IS NULL;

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

INSERT INTO public.canteen_settings (canteen_id, vote_threshold, order_service_fee, order_site_fee)
SELECT id, 30, 2, 3 FROM public.canteens
ON CONFLICT (canteen_id) DO UPDATE
SET order_service_fee = EXCLUDED.order_service_fee,
    order_site_fee = EXCLUDED.order_site_fee;

-- 4) RPC to update staff code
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