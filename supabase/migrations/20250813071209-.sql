-- Create vote_tracking table to store detailed voting information for staff visibility
CREATE TABLE public.vote_tracking (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  canteen_id uuid NOT NULL REFERENCES public.canteens(id) ON DELETE CASCADE,
  voting_item_id uuid NOT NULL REFERENCES public.voting_items(id) ON DELETE CASCADE,
  user_name text NOT NULL,
  usn text NOT NULL,
  vote_day date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  locked_at timestamp with time zone,
  is_locked boolean NOT NULL DEFAULT false,
  UNIQUE(user_id, canteen_id, vote_day)
);

-- Enable RLS
ALTER TABLE public.vote_tracking ENABLE ROW LEVEL SECURITY;

-- RLS policies for vote_tracking
CREATE POLICY "Users can insert their own vote tracking" 
ON public.vote_tracking 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own vote tracking" 
ON public.vote_tracking 
FOR UPDATE 
USING (auth.uid() = user_id AND NOT is_locked);

CREATE POLICY "Users can view their own vote tracking" 
ON public.vote_tracking 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Staff can view vote tracking for their canteen" 
ON public.vote_tracking 
FOR SELECT 
USING (is_staff_for_canteen(auth.uid(), canteen_id));

-- Add custom message field to canteen_settings for dynamic messaging
ALTER TABLE public.canteen_settings 
ADD COLUMN IF NOT EXISTS voting_message text DEFAULT 'Items with enough votes will be prepared tomorrow';

-- Update voting sessions to have auto-conclude functionality
ALTER TABLE public.voting_sessions 
ADD COLUMN IF NOT EXISTS auto_conclude boolean DEFAULT true;

-- Create function to check if voting should auto-conclude
CREATE OR REPLACE FUNCTION public.check_auto_conclude_voting()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  canteen_record record;
  item_record record;
  threshold_reached boolean := false;
BEGIN
  -- Check each canteen's voting session
  FOR canteen_record IN 
    SELECT DISTINCT canteen_id, vote_threshold 
    FROM public.canteen_settings cs
    WHERE EXISTS (
      SELECT 1 FROM public.voting_sessions vs 
      WHERE vs.canteen_id = cs.canteen_id 
        AND vs.session_date = CURRENT_DATE 
        AND vs.status = 'active'
    )
  LOOP
    -- Check if any item has reached threshold
    SELECT EXISTS (
      SELECT 1 
      FROM public.voting_items vi
      LEFT JOIN public.votes v ON v.voting_item_id = vi.id AND v.vote_day = CURRENT_DATE
      WHERE vi.canteen_id = canteen_record.canteen_id
        AND vi.is_active = true
      GROUP BY vi.id
      HAVING COUNT(v.id) >= canteen_record.vote_threshold
    ) INTO threshold_reached;
    
    -- Auto-conclude if threshold reached
    IF threshold_reached THEN
      UPDATE public.voting_sessions 
      SET status = 'concluded',
          concluded_at = now(),
          result_message = 'Voting concluded automatically - threshold reached'
      WHERE canteen_id = canteen_record.canteen_id 
        AND session_date = CURRENT_DATE 
        AND status = 'active';
    END IF;
  END LOOP;
END;
$function$;