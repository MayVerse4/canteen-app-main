-- Add explicit deny-all policy to silence linter on order_tokens
DO $$ BEGIN
  CREATE POLICY "No direct access to order_tokens"
  ON public.order_tokens
  FOR ALL TO authenticated
  USING (false)
  WITH CHECK (false);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;