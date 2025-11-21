-- Add voting session management and settings
CREATE TABLE IF NOT EXISTS public.voting_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  canteen_id UUID NOT NULL,
  session_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'concluded')),
  concluded_at TIMESTAMP WITH TIME ZONE,
  vote_threshold INTEGER NOT NULL DEFAULT 30,
  result_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(canteen_id, session_date)
);

-- Enable RLS
ALTER TABLE public.voting_sessions ENABLE ROW LEVEL SECURITY;

-- RLS policies for voting sessions
CREATE POLICY "Users can view voting sessions" ON public.voting_sessions
FOR SELECT USING (true);

CREATE POLICY "Staff can manage voting sessions" ON public.voting_sessions
FOR ALL USING (is_staff_for_canteen(auth.uid(), canteen_id))
WITH CHECK (is_staff_for_canteen(auth.uid(), canteen_id));

-- Add trigger for updated_at
CREATE TRIGGER update_voting_sessions_updated_at
BEFORE UPDATE ON public.voting_sessions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function to conclude voting at 10 PM
CREATE OR REPLACE FUNCTION public.conclude_daily_voting()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- Update all active voting sessions to concluded
  UPDATE public.voting_sessions 
  SET status = 'concluded',
      concluded_at = now()
  WHERE status = 'active' 
    AND session_date = CURRENT_DATE
    AND EXTRACT(hour FROM now() AT TIME ZONE 'Asia/Kolkata') >= 22;
END;
$$;

-- Function to get voting results
CREATE OR REPLACE FUNCTION public.get_voting_results(p_canteen_id uuid, p_session_date date)
RETURNS TABLE(
  item_name text,
  vote_count integer,
  will_be_prepared boolean,
  vote_threshold integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  session_threshold integer;
BEGIN
  -- Get threshold for this session
  SELECT vs.vote_threshold INTO session_threshold
  FROM public.voting_sessions vs
  WHERE vs.canteen_id = p_canteen_id 
    AND vs.session_date = p_session_date;
  
  -- Default threshold if no session found
  IF session_threshold IS NULL THEN
    session_threshold := 30;
  END IF;
  
  RETURN QUERY
  SELECT 
    vi.name as item_name,
    COALESCE(COUNT(v.id), 0)::integer as vote_count,
    COALESCE(COUNT(v.id), 0) >= session_threshold as will_be_prepared,
    session_threshold as vote_threshold
  FROM public.voting_items vi
  LEFT JOIN public.votes v ON v.voting_item_id = vi.id AND v.vote_day = p_session_date
  WHERE vi.canteen_id = p_canteen_id
    AND vi.is_active = true
  GROUP BY vi.id, vi.name, session_threshold
  ORDER BY vote_count DESC, item_name ASC;
END;
$$;