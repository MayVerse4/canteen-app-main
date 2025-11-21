-- Enhanced Staff Dashboard & Voting System Database Functions

-- Add order preparation tracking
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS prepare_time_minutes integer;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS prepare_started_at timestamp with time zone;

-- Add dynamic voting threshold to canteen_settings
ALTER TABLE public.canteen_settings ADD COLUMN IF NOT EXISTS dynamic_vote_threshold integer DEFAULT 30;

-- Create function to get eligible voting items that crossed threshold
CREATE OR REPLACE FUNCTION public.get_eligible_voting_items(p_canteen_id uuid, p_session_date date DEFAULT CURRENT_DATE)
RETURNS TABLE(
  voting_item_id uuid,
  item_name text,
  vote_count integer,
  price numeric,
  threshold_met boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  threshold_value integer;
BEGIN
  -- Get current threshold
  SELECT COALESCE(cs.dynamic_vote_threshold, cs.vote_threshold, 30) INTO threshold_value
  FROM public.canteen_settings cs
  WHERE cs.canteen_id = p_canteen_id;
  
  IF threshold_value IS NULL THEN
    threshold_value := 30;
  END IF;
  
  RETURN QUERY
  SELECT 
    vi.id as voting_item_id,
    vi.name as item_name,
    COALESCE(COUNT(v.id), 0)::integer as vote_count,
    vi.price,
    COALESCE(COUNT(v.id), 0) >= threshold_value as threshold_met
  FROM public.voting_items vi
  LEFT JOIN public.votes v ON v.voting_item_id = vi.id AND v.vote_day = p_session_date
  WHERE vi.canteen_id = p_canteen_id
    AND vi.is_active = true
  GROUP BY vi.id, vi.name, vi.price, threshold_value
  HAVING COALESCE(COUNT(v.id), 0) >= threshold_value
  ORDER BY vote_count DESC;
END;
$$;

-- Create function to automatically migrate voters to attendance tracker
CREATE OR REPLACE FUNCTION public.migrate_voters_to_attendance(p_canteen_id uuid, p_session_date date DEFAULT CURRENT_DATE)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  migrated_count integer := 0;
  item_record record;
BEGIN
  -- Get eligible items (those that crossed threshold)
  FOR item_record IN 
    SELECT voting_item_id, item_name, vote_count
    FROM public.get_eligible_voting_items(p_canteen_id, p_session_date)
    WHERE threshold_met = true
  LOOP
    -- Migrate voters for this item to attendance tracker
    INSERT INTO public.voter_attendance (user_id, canteen_id, voting_item_id, vote_day, status)
    SELECT v.user_id, v.canteen_id, v.voting_item_id, v.vote_day, 'pending'
    FROM public.votes v
    WHERE v.canteen_id = p_canteen_id
      AND v.voting_item_id = item_record.voting_item_id
      AND v.vote_day = p_session_date
    ON CONFLICT (user_id, voting_item_id, vote_day) DO NOTHING;
    
    GET DIAGNOSTICS migrated_count = ROW_COUNT;
  END LOOP;
  
  RETURN json_build_object(
    'success', true,
    'migrated_count', migrated_count
  );
END;
$$;

-- Create function to reset daily voting session
CREATE OR REPLACE FUNCTION public.reset_daily_voting_session(p_canteen_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  today_date date := CURRENT_DATE;
  threshold_value integer;
BEGIN
  -- Get threshold from canteen settings
  SELECT COALESCE(cs.dynamic_vote_threshold, cs.vote_threshold, 30) INTO threshold_value
  FROM public.canteen_settings cs
  WHERE cs.canteen_id = p_canteen_id;
  
  IF threshold_value IS NULL THEN
    threshold_value := 30;
  END IF;
  
  -- Create new active voting session for today
  INSERT INTO public.voting_sessions (
    canteen_id, session_date, status, vote_threshold, auto_conclude
  ) VALUES (
    p_canteen_id, today_date, 'active', threshold_value, true
  )
  ON CONFLICT (canteen_id, session_date) 
  DO UPDATE SET 
    status = 'active',
    vote_threshold = threshold_value,
    concluded_at = NULL,
    result_message = NULL;
  
  RETURN json_build_object('success', true, 'threshold', threshold_value);
END;
$$;

-- Create function to update dynamic threshold
CREATE OR REPLACE FUNCTION public.update_vote_threshold(p_canteen_id uuid, p_new_threshold integer)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Validate threshold
  IF p_new_threshold < 1 OR p_new_threshold > 200 THEN
    RETURN json_build_object('success', false, 'error', 'Threshold must be between 1 and 200');
  END IF;
  
  -- Update canteen settings
  INSERT INTO public.canteen_settings (canteen_id, dynamic_vote_threshold)
  VALUES (p_canteen_id, p_new_threshold)
  ON CONFLICT (canteen_id) 
  DO UPDATE SET 
    dynamic_vote_threshold = p_new_threshold,
    updated_at = now();
  
  -- Update today's voting session threshold if active
  UPDATE public.voting_sessions
  SET vote_threshold = p_new_threshold
  WHERE canteen_id = p_canteen_id 
    AND session_date = CURRENT_DATE 
    AND status = 'active';
  
  RETURN json_build_object('success', true, 'new_threshold', p_new_threshold);
END;
$$;

-- Create function to check and send threshold notifications
CREATE OR REPLACE FUNCTION public.check_threshold_notifications(p_canteen_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  notification_count integer := 0;
  item_record record;
  threshold_value integer;
  custom_message text;
BEGIN
  -- Get threshold and message
  SELECT 
    COALESCE(cs.dynamic_vote_threshold, cs.vote_threshold, 30),
    COALESCE(cs.voting_message, 'Items with enough votes will be prepared tomorrow')
  INTO threshold_value, custom_message
  FROM public.canteen_settings cs
  WHERE cs.canteen_id = p_canteen_id;
  
  IF threshold_value IS NULL THEN
    threshold_value := 30;
    custom_message := 'Items with enough votes will be prepared tomorrow';
  END IF;
  
  -- Check items that just crossed threshold
  FOR item_record IN 
    SELECT voting_item_id, item_name, vote_count
    FROM public.get_eligible_voting_items(p_canteen_id, CURRENT_DATE)
    WHERE threshold_met = true
  LOOP
    notification_count := notification_count + 1;
  END LOOP;
  
  RETURN json_build_object(
    'success', true,
    'items_ready', notification_count,
    'threshold', threshold_value,
    'message', custom_message
  );
END;
$$;

-- Create function to start order preparation
CREATE OR REPLACE FUNCTION public.start_order_preparation(p_order_id uuid, p_prepare_minutes integer)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Validate prepare time
  IF p_prepare_minutes < 1 OR p_prepare_minutes > 120 THEN
    RETURN json_build_object('success', false, 'error', 'Preparation time must be between 1 and 120 minutes');
  END IF;
  
  -- Update order with preparation time
  UPDATE public.orders
  SET 
    prepare_time_minutes = p_prepare_minutes,
    prepare_started_at = now(),
    status = 'preparing'
  WHERE id = p_order_id
    AND status = 'pending';
  
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Order not found or already processed');
  END IF;
  
  RETURN json_build_object('success', true, 'prepare_minutes', p_prepare_minutes);
END;
$$;

-- Create function to mark order as ready
CREATE OR REPLACE FUNCTION public.mark_order_ready(p_order_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.orders
  SET 
    status = 'ready',
    ready_at = now()
  WHERE id = p_order_id
    AND status IN ('pending', 'preparing');
  
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Order not found or cannot be marked ready');
  END IF;
  
  RETURN json_build_object('success', true);
END;
$$;

-- Enable realtime for orders table (for live updates)
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;

-- Add proper indexes for performance
CREATE INDEX IF NOT EXISTS idx_voting_sessions_canteen_date ON public.voting_sessions(canteen_id, session_date);
CREATE INDEX IF NOT EXISTS idx_voter_attendance_canteen_day ON public.voter_attendance(canteen_id, vote_day);
CREATE INDEX IF NOT EXISTS idx_votes_canteen_day ON public.votes(canteen_id, vote_day);
CREATE INDEX IF NOT EXISTS idx_orders_canteen_status ON public.orders(canteen_id, status);