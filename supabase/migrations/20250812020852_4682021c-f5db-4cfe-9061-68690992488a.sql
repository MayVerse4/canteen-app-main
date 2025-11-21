-- 1) Types
DO $$ BEGIN
  CREATE TYPE public.discount_type AS ENUM ('fixed', 'percent');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2) Helper function to check staff for a canteen
CREATE OR REPLACE FUNCTION public.is_staff_for_canteen(_user_id uuid, _canteen_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = _user_id
      AND lower(p.user_type) = 'staff'
      AND p.canteen_id = _canteen_id
  );
$$;

-- 3) Menu items
CREATE TABLE IF NOT EXISTS public.menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  canteen_id uuid NOT NULL,
  name text NOT NULL,
  image_url text,
  price numeric(10,2) NOT NULL CHECK (price >= 0),
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;

-- Policies for menu_items
DO $$ BEGIN
  CREATE POLICY "Authenticated can view available menu items"
  ON public.menu_items FOR SELECT TO authenticated
  USING (is_available = true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Staff can insert menu items"
  ON public.menu_items FOR INSERT TO authenticated
  WITH CHECK (public.is_staff_for_canteen(auth.uid(), canteen_id));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Staff can update menu items"
  ON public.menu_items FOR UPDATE TO authenticated
  USING (public.is_staff_for_canteen(auth.uid(), canteen_id))
  WITH CHECK (public.is_staff_for_canteen(auth.uid(), canteen_id));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Staff can delete menu items"
  ON public.menu_items FOR DELETE TO authenticated
  USING (public.is_staff_for_canteen(auth.uid(), canteen_id));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Updated at trigger for menu_items
DO $$ BEGIN
  CREATE TRIGGER update_menu_items_updated_at
  BEFORE UPDATE ON public.menu_items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_menu_items_canteen_available ON public.menu_items (canteen_id) WHERE is_available = true;

-- 4) Voting items
CREATE TABLE IF NOT EXISTS public.voting_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  canteen_id uuid NOT NULL,
  name text NOT NULL,
  image_url text,
  price numeric(10,2),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.voting_items ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Authenticated can view active voting items"
  ON public.voting_items FOR SELECT TO authenticated
  USING (is_active = true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Staff can manage voting items (insert)"
  ON public.voting_items FOR INSERT TO authenticated
  WITH CHECK (public.is_staff_for_canteen(auth.uid(), canteen_id));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Staff can manage voting items (update)"
  ON public.voting_items FOR UPDATE TO authenticated
  USING (public.is_staff_for_canteen(auth.uid(), canteen_id))
  WITH CHECK (public.is_staff_for_canteen(auth.uid(), canteen_id));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Staff can manage voting items (delete)"
  ON public.voting_items FOR DELETE TO authenticated
  USING (public.is_staff_for_canteen(auth.uid(), canteen_id));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TRIGGER update_voting_items_updated_at
  BEFORE UPDATE ON public.voting_items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_voting_items_canteen_active ON public.voting_items (canteen_id) WHERE is_active = true;

-- 5) Votes
CREATE TABLE IF NOT EXISTS public.votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  canteen_id uuid NOT NULL,
  voting_item_id uuid NOT NULL,
  vote_day date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS uq_votes_user_item_day ON public.votes (user_id, voting_item_id, vote_day);

DO $$ BEGIN
  CREATE POLICY "Users can insert their own votes"
  ON public.votes FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Users or staff can view votes"
  ON public.votes FOR SELECT TO authenticated
  USING ((auth.uid() = user_id) OR public.is_staff_for_canteen(auth.uid(), canteen_id));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 6) Per-canteen settings
CREATE TABLE IF NOT EXISTS public.canteen_settings (
  canteen_id uuid PRIMARY KEY,
  vote_threshold integer NOT NULL DEFAULT 30,
  order_service_fee numeric(10,2) NOT NULL DEFAULT 2,
  order_site_fee numeric(10,2) NOT NULL DEFAULT 2,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.canteen_settings ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Authenticated can view canteen settings"
  ON public.canteen_settings FOR SELECT TO authenticated
  USING (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Staff can upsert canteen settings"
  ON public.canteen_settings FOR INSERT TO authenticated
  WITH CHECK (public.is_staff_for_canteen(auth.uid(), canteen_id));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Staff can update canteen settings"
  ON public.canteen_settings FOR UPDATE TO authenticated
  USING (public.is_staff_for_canteen(auth.uid(), canteen_id))
  WITH CHECK (public.is_staff_for_canteen(auth.uid(), canteen_id));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 7) Orders
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  canteen_id uuid NOT NULL,
  items_subtotal numeric(10,2) NOT NULL DEFAULT 0,
  service_fee numeric(10,2) NOT NULL DEFAULT 2,
  site_fee numeric(10,2) NOT NULL DEFAULT 2,
  discount_amount numeric(10,2) NOT NULL DEFAULT 0,
  total_amount numeric(10,2) NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  token_number integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  ready_at timestamptz,
  cancel_until timestamptz NOT NULL DEFAULT (now() + interval '30 seconds'),
  payment_method text,
  payment_reference text
);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders (user_id);
CREATE INDEX IF NOT EXISTS idx_orders_canteen_created ON public.orders (canteen_id, created_at);

DO $$ BEGIN
  CREATE POLICY "Users can create their own orders"
  ON public.orders FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Users or staff can view orders"
  ON public.orders FOR SELECT TO authenticated
  USING ((auth.uid() = user_id) OR public.is_staff_for_canteen(auth.uid(), canteen_id));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Users can cancel their order within window"
  ON public.orders FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND now() <= cancel_until)
  WITH CHECK (auth.uid() = user_id AND now() <= cancel_until);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Staff can update orders for their canteen"
  ON public.orders FOR UPDATE TO authenticated
  USING (public.is_staff_for_canteen(auth.uid(), canteen_id))
  WITH CHECK (public.is_staff_for_canteen(auth.uid(), canteen_id));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Updated at trigger for orders
DO $$ BEGIN
  CREATE TRIGGER update_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Token management table
CREATE TABLE IF NOT EXISTS public.order_tokens (
  canteen_id uuid NOT NULL,
  token_date date NOT NULL,
  next_token integer NOT NULL DEFAULT 1,
  PRIMARY KEY (canteen_id, token_date)
);

-- Function to assign token numbers atomically
CREATE OR REPLACE FUNCTION public.assign_order_token()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
  _date date := (NEW.created_at AT TIME ZONE 'UTC')::date;
  _next integer;
BEGIN
  INSERT INTO public.order_tokens (canteen_id, token_date, next_token)
  VALUES (NEW.canteen_id, _date, 1)
  ON CONFLICT (canteen_id, token_date)
  DO UPDATE SET next_token = public.order_tokens.next_token + 1
  RETURNING next_token INTO _next;

  NEW.token_number := _next;
  RETURN NEW;
END;$$;

-- Trigger to assign token before insert
DO $$ BEGIN
  CREATE TRIGGER trg_assign_order_token
  BEFORE INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.assign_order_token();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Optional: restrict user updates to only allow setting status to 'cancelled'
CREATE OR REPLACE FUNCTION public.restrict_user_order_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  IF auth.uid() = NEW.user_id THEN
    IF now() > NEW.cancel_until THEN
      RAISE EXCEPTION 'Cancel window elapsed';
    END IF;
    IF NOT (NEW.status = 'cancelled') THEN
      RAISE EXCEPTION 'Only cancellation is allowed by user';
    END IF;
    -- Prevent users from changing monetary or identity fields
    IF NEW.canteen_id <> OLD.canteen_id
       OR NEW.items_subtotal <> OLD.items_subtotal
       OR NEW.service_fee <> OLD.service_fee
       OR NEW.site_fee <> OLD.site_fee
       OR NEW.discount_amount <> OLD.discount_amount
       OR NEW.total_amount <> OLD.total_amount
       OR NEW.token_number <> OLD.token_number
       OR COALESCE(NEW.payment_method,'') <> COALESCE(OLD.payment_method,'')
       OR COALESCE(NEW.payment_reference,'') <> COALESCE(OLD.payment_reference,'') THEN
      RAISE EXCEPTION 'Only status change to cancelled is allowed';
    END IF;
  END IF;
  RETURN NEW;
END;$$;

DO $$ BEGIN
  CREATE TRIGGER trg_restrict_user_order_update
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.restrict_user_order_update();
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 8) Order items
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  menu_item_id uuid NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(10,2) NOT NULL,
  total_price numeric(10,2) NOT NULL
);

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items (order_id);

DO $$ BEGIN
  CREATE POLICY "Users or staff can view order items"
  ON public.order_items FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND ((auth.uid() = o.user_id) OR public.is_staff_for_canteen(auth.uid(), o.canteen_id))
    )
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Users can insert order items for their own pending order"
  ON public.order_items FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND auth.uid() = o.user_id AND o.status = 'pending'
    )
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 9) Coupons
CREATE TABLE IF NOT EXISTS public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  discount_type public.discount_type NOT NULL DEFAULT 'fixed',
  amount numeric(10,2) NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  valid_from date,
  valid_to date,
  canteen_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY "Authenticated can view active coupons"
  ON public.coupons FOR SELECT TO authenticated
  USING (is_active = true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Staff can manage canteen coupons (insert)"
  ON public.coupons FOR INSERT TO authenticated
  WITH CHECK (
    canteen_id IS NOT NULL AND public.is_staff_for_canteen(auth.uid(), canteen_id)
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Staff can manage canteen coupons (update)"
  ON public.coupons FOR UPDATE TO authenticated
  USING (
    canteen_id IS NOT NULL AND public.is_staff_for_canteen(auth.uid(), canteen_id)
  )
  WITH CHECK (
    canteen_id IS NOT NULL AND public.is_staff_for_canteen(auth.uid(), canteen_id)
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Staff can manage canteen coupons (delete)"
  ON public.coupons FOR DELETE TO authenticated
  USING (
    canteen_id IS NOT NULL AND public.is_staff_for_canteen(auth.uid(), canteen_id)
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 10) Voting counts helper
CREATE OR REPLACE FUNCTION public.get_vote_counts(p_canteen_id uuid, p_vote_day date)
RETURNS TABLE(voting_item_id uuid, item_name text, vote_count integer)
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $$
  SELECT vi.id, vi.name, COALESCE(COUNT(v.id), 0)::int AS vote_count
  FROM public.voting_items vi
  LEFT JOIN public.votes v
    ON v.voting_item_id = vi.id AND v.vote_day = p_vote_day
  WHERE vi.canteen_id = p_canteen_id AND vi.is_active = true
  GROUP BY vi.id, vi.name
  ORDER BY vi.name;
$$;

-- 11) Add avatar_url to profiles
DO $$ BEGIN
  ALTER TABLE public.profiles ADD COLUMN avatar_url text;
EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- 12) Storage bucket for avatars and policies
DO $$ BEGIN
  INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true);
EXCEPTION WHEN unique_violation THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Avatar images are publicly accessible"
  ON storage.objects FOR SELECT TO public
  USING (bucket_id = 'avatars');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Users can upload their own avatar"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Users can update their own avatar"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1])
  WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;