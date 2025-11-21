-- Add min_order_value column to coupons table
ALTER TABLE public.coupons 
ADD COLUMN min_order_value numeric NOT NULL DEFAULT 0;

-- Update existing coupons with reasonable minimum values
UPDATE public.coupons 
SET min_order_value = CASE 
  WHEN discount_type = 'percentage' AND amount >= 20 THEN 100
  WHEN discount_type = 'percentage' AND amount >= 10 THEN 50
  WHEN discount_type = 'fixed' AND amount >= 50 THEN amount * 2
  WHEN discount_type = 'fixed' AND amount >= 20 THEN amount * 1.5
  ELSE 25
END;