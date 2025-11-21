-- Phase 3: Create Revenue Model System Database Schema

-- 1. Create vote_penalties table to track 25% penalties for no-shows
CREATE TABLE public.vote_penalties (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  canteen_id UUID NOT NULL,
  voting_item_id UUID NOT NULL,
  vote_day DATE NOT NULL DEFAULT CURRENT_DATE,
  penalty_amount NUMERIC NOT NULL DEFAULT 0,
  item_price NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'waived')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 2. Create payment_dues table for tracking total outstanding amounts
CREATE TABLE public.payment_dues (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  canteen_id UUID NOT NULL,
  total_due NUMERIC NOT NULL DEFAULT 0,
  total_paid NUMERIC NOT NULL DEFAULT 0,
  last_updated TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 3. Create penalty_transactions table for payment history
CREATE TABLE public.penalty_transactions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  canteen_id UUID NOT NULL,
  penalty_id UUID,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('penalty_added', 'payment', 'waiver')),
  amount NUMERIC NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 4. Create voter_attendance table to track served/unserved status
CREATE TABLE public.voter_attendance (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  canteen_id UUID NOT NULL,
  voting_item_id UUID NOT NULL,
  vote_day DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'served', 'unserved')),
  marked_by UUID,
  marked_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, voting_item_id, vote_day)
);

-- Enable RLS on all new tables
ALTER TABLE public.vote_penalties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_dues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.penalty_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voter_attendance ENABLE ROW LEVEL SECURITY;

-- RLS Policies for vote_penalties
CREATE POLICY "Users can view their own penalties" ON public.vote_penalties
FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Staff can view penalties for their canteen" ON public.vote_penalties
FOR SELECT USING (is_staff_for_canteen(auth.uid(), canteen_id));

CREATE POLICY "Staff can manage penalties for their canteen" ON public.vote_penalties
FOR ALL USING (is_staff_for_canteen(auth.uid(), canteen_id));

-- RLS Policies for payment_dues
CREATE POLICY "Users can view their own dues" ON public.payment_dues
FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Staff can view dues for their canteen" ON public.payment_dues
FOR SELECT USING (is_staff_for_canteen(auth.uid(), canteen_id));

CREATE POLICY "System can manage dues" ON public.payment_dues
FOR ALL USING (true);

-- RLS Policies for penalty_transactions
CREATE POLICY "Users can view their own transactions" ON public.penalty_transactions
FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Staff can view transactions for their canteen" ON public.penalty_transactions
FOR SELECT USING (is_staff_for_canteen(auth.uid(), canteen_id));

CREATE POLICY "System can insert transactions" ON public.penalty_transactions
FOR INSERT WITH CHECK (true);

-- RLS Policies for voter_attendance
CREATE POLICY "Users can view their own attendance" ON public.voter_attendance
FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Staff can manage attendance for their canteen" ON public.voter_attendance
FOR ALL USING (is_staff_for_canteen(auth.uid(), canteen_id));

CREATE POLICY "System can create attendance records" ON public.voter_attendance
FOR INSERT WITH CHECK (true);

-- Triggers for updated_at
CREATE TRIGGER update_vote_penalties_updated_at
BEFORE UPDATE ON public.vote_penalties
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_payment_dues_updated_at
BEFORE UPDATE ON public.payment_dues
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function to create voter attendance records when votes are cast
CREATE OR REPLACE FUNCTION public.create_voter_attendance()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Create attendance record for new vote
  INSERT INTO public.voter_attendance (user_id, canteen_id, voting_item_id, vote_day)
  VALUES (NEW.user_id, NEW.canteen_id, NEW.voting_item_id, NEW.vote_day)
  ON CONFLICT (user_id, voting_item_id, vote_day) DO NOTHING;
  
  RETURN NEW;
END;
$$;

-- Trigger to create voter attendance when votes are cast
CREATE TRIGGER create_voter_attendance_on_vote
AFTER INSERT ON public.votes
FOR EACH ROW
EXECUTE FUNCTION public.create_voter_attendance();

-- Function to generate penalties for unserved voters
CREATE OR REPLACE FUNCTION public.generate_penalty_for_unserved(
  p_attendance_id UUID,
  p_item_price NUMERIC
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_attendance RECORD;
  v_penalty_amount NUMERIC;
  v_penalty_id UUID;
BEGIN
  -- Get attendance record
  SELECT * INTO v_attendance
  FROM public.voter_attendance
  WHERE id = p_attendance_id AND status = 'pending';
  
  IF v_attendance IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'Attendance record not found or already processed');
  END IF;
  
  -- Calculate 25% penalty
  v_penalty_amount := p_item_price * 0.25;
  
  -- Create penalty record
  INSERT INTO public.vote_penalties (
    user_id, canteen_id, voting_item_id, vote_day,
    penalty_amount, item_price, status
  ) VALUES (
    v_attendance.user_id, v_attendance.canteen_id, v_attendance.voting_item_id, v_attendance.vote_day,
    v_penalty_amount, p_item_price, 'pending'
  ) RETURNING id INTO v_penalty_id;
  
  -- Update attendance status
  UPDATE public.voter_attendance
  SET status = 'unserved', marked_by = auth.uid(), marked_at = now()
  WHERE id = p_attendance_id;
  
  -- Update payment dues
  INSERT INTO public.payment_dues (user_id, canteen_id, total_due)
  VALUES (v_attendance.user_id, v_attendance.canteen_id, v_penalty_amount)
  ON CONFLICT (user_id, canteen_id) 
  DO UPDATE SET 
    total_due = payment_dues.total_due + v_penalty_amount,
    last_updated = now();
  
  -- Create transaction record
  INSERT INTO public.penalty_transactions (
    user_id, canteen_id, penalty_id, transaction_type, amount, description
  ) VALUES (
    v_attendance.user_id, v_attendance.canteen_id, v_penalty_id, 'penalty_added', v_penalty_amount,
    'Penalty for not collecting voted food item'
  );
  
  RETURN json_build_object('success', true, 'penalty_id', v_penalty_id, 'amount', v_penalty_amount);
END;
$$;

-- Function to mark voter as served
CREATE OR REPLACE FUNCTION public.mark_voter_served(p_attendance_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE public.voter_attendance
  SET status = 'served', marked_by = auth.uid(), marked_at = now()
  WHERE id = p_attendance_id AND status = 'pending';
  
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Attendance record not found or already processed');
  END IF;
  
  RETURN json_build_object('success', true);
END;
$$;

-- Function to get user's payment dues summary
CREATE OR REPLACE FUNCTION public.get_user_payment_dues(p_user_id UUID DEFAULT NULL)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id UUID := COALESCE(p_user_id, auth.uid());
  v_total_due NUMERIC := 0;
  v_penalties JSON;
  v_transactions JSON;
BEGIN
  -- Get total dues across all canteens
  SELECT COALESCE(SUM(total_due - total_paid), 0) INTO v_total_due
  FROM public.payment_dues
  WHERE user_id = v_user_id;
  
  -- Get pending penalties
  SELECT json_agg(
    json_build_object(
      'id', vp.id,
      'canteen_id', vp.canteen_id,
      'item_name', vi.name,
      'penalty_amount', vp.penalty_amount,
      'vote_day', vp.vote_day,
      'status', vp.status
    )
  ) INTO v_penalties
  FROM public.vote_penalties vp
  LEFT JOIN public.voting_items vi ON vi.id = vp.voting_item_id
  WHERE vp.user_id = v_user_id AND vp.status = 'pending';
  
  -- Get recent transactions
  SELECT json_agg(
    json_build_object(
      'id', pt.id,
      'transaction_type', pt.transaction_type,
      'amount', pt.amount,
      'description', pt.description,
      'created_at', pt.created_at
    )
  ) INTO v_transactions
  FROM public.penalty_transactions pt
  WHERE pt.user_id = v_user_id
  ORDER BY pt.created_at DESC
  LIMIT 10;
  
  RETURN json_build_object(
    'total_due', v_total_due,
    'penalties', COALESCE(v_penalties, '[]'::json),
    'transactions', COALESCE(v_transactions, '[]'::json)
  );
END;
$$;