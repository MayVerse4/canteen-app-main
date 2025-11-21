-- Fix security warnings by updating all functions with proper search_path
-- This addresses the security vulnerability where functions don't have explicit search_path set

-- Update the update_updated_at_column function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER 
SECURITY DEFINER SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Update the handle_new_user function  
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name')
  );
  RETURN NEW;
END;
$$;

-- Update the generate_token_id function
CREATE OR REPLACE FUNCTION public.generate_token_id()
RETURNS TEXT
SECURITY DEFINER SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
  RETURN 'TKN-' || UPPER(SUBSTRING(gen_random_uuid()::text, 1, 8));
END;
$$;

-- Update the check_auto_conclude_voting function
CREATE OR REPLACE FUNCTION public.check_auto_conclude_voting()
RETURNS void
SECURITY DEFINER SET search_path = ''
LANGUAGE plpgsql AS $$
DECLARE
  canteen_record RECORD;
  voting_record RECORD;
BEGIN
  -- Loop through each canteen
  FOR canteen_record IN SELECT id, name FROM public.canteens LOOP
    -- Check if there are voting items for today that haven't been concluded
    IF EXISTS (
      SELECT 1 FROM public.voting_items 
      WHERE canteen_id = canteen_record.id 
      AND voting_date = CURRENT_DATE 
      AND active = true
    ) THEN
      -- Update vote counts and conclude voting for items that meet threshold
      FOR voting_record IN 
        SELECT vi.id, vi.name, vi.vote_count, cs.voting_threshold
        FROM public.voting_items vi
        JOIN public.canteen_settings cs ON vi.canteen_id = cs.canteen_id
        WHERE vi.canteen_id = canteen_record.id 
        AND vi.voting_date = CURRENT_DATE 
        AND vi.active = true
      LOOP
        -- If vote count meets or exceeds threshold, mark as concluded
        IF voting_record.vote_count >= voting_record.voting_threshold THEN
          UPDATE public.voting_items 
          SET active = false 
          WHERE id = voting_record.id;
        END IF;
      END LOOP;
    END IF;
  END LOOP;
END;
$$;