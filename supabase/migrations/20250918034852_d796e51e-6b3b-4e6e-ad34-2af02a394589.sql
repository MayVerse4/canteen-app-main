-- Update existing menu items with categories and allergens
-- Masala Dosa → Breakfast, Gluten
UPDATE public.menu_items 
SET category_id = '5c3897ea-b995-499a-8f05-4a9eaed5f454', 
    allergen_ids = ARRAY['9ea19659-dc34-4008-9e30-b88d48e3df91']::uuid[],
    allergen_info = 'Contains gluten from rice flour batter'
WHERE name = 'Masala Dosa';

-- Chicken Butter Masala → Lunch, Dairy  
UPDATE public.menu_items 
SET category_id = '4c6b8516-6a31-4204-ab49-f4426b64d7a7',
    allergen_ids = ARRAY['b3b918bb-6f3a-44f4-af94-0e65ee5e7a46']::uuid[],
    allergen_info = 'Contains dairy products (butter, cream)'
WHERE name = 'Chicken Butter Masala';

-- Samosa → Snacks, Gluten
UPDATE public.menu_items 
SET category_id = '89d47955-f2f9-41da-ab34-9d0f6fc7080a',
    allergen_ids = ARRAY['9ea19659-dc34-4008-9e30-b88d48e3df91']::uuid[],
    allergen_info = 'Contains gluten from wheat flour'
WHERE name = 'Samosa';

-- Paratha with Sabji → Breakfast, Gluten
UPDATE public.menu_items 
SET category_id = '5c3897ea-b995-499a-8f05-4a9eaed5f454',
    allergen_ids = ARRAY['9ea19659-dc34-4008-9e30-b88d48e3df91']::uuid[],
    allergen_info = 'Contains gluten from wheat flour (maida)'
WHERE name = 'Paratha with Sabji';

-- Paneer Puff → Snacks, Dairy + Gluten
UPDATE public.menu_items 
SET category_id = '89d47955-f2f9-41da-ab34-9d0f6fc7080a',
    allergen_ids = ARRAY['b3b918bb-6f3a-44f4-af94-0e65ee5e7a46', '9ea19659-dc34-4008-9e30-b88d48e3df91']::uuid[],
    allergen_info = 'Contains dairy (paneer) and gluten from pastry'
WHERE name = 'Paneer Puff';

-- Lassi → Beverages, Dairy
UPDATE public.menu_items 
SET category_id = 'ac05c6e7-c134-4f25-8405-05bb30230c8f',
    allergen_ids = ARRAY['b3b918bb-6f3a-44f4-af94-0e65ee5e7a46']::uuid[],
    allergen_info = 'Contains dairy products (yogurt, milk)'
WHERE name = 'Lassi';

-- Maggie → Fast Food, Gluten
UPDATE public.menu_items 
SET category_id = '5ae5a091-a91c-4646-9a2c-053c4e806c36',
    allergen_ids = ARRAY['9ea19659-dc34-4008-9e30-b88d48e3df91']::uuid[],
    allergen_info = 'Contains gluten from wheat noodles'
WHERE name = 'Maggie';

-- Egg Puff → Snacks, Eggs + Gluten
UPDATE public.menu_items 
SET category_id = '89d47955-f2f9-41da-ab34-9d0f6fc7080a',
    allergen_ids = ARRAY['43979d7f-a810-49a7-acb8-1c03bb9fd6f2', '9ea19659-dc34-4008-9e30-b88d48e3df91']::uuid[],
    allergen_info = 'Contains eggs and gluten from pastry'
WHERE name = 'Egg Puff';

-- Tea → Beverages, Dairy
UPDATE public.menu_items 
SET category_id = 'ac05c6e7-c134-4f25-8405-05bb30230c8f',
    allergen_ids = ARRAY['b3b918bb-6f3a-44f4-af94-0e65ee5e7a46']::uuid[],
    allergen_info = 'Contains dairy (milk)'
WHERE name = 'Tea';

-- Coffee → Beverages, Dairy
UPDATE public.menu_items 
SET category_id = 'ac05c6e7-c134-4f25-8405-05bb30230c8f',
    allergen_ids = ARRAY['b3b918bb-6f3a-44f4-af94-0e65ee5e7a46']::uuid[],
    allergen_info = 'May contain dairy if milk is added'
WHERE name = 'Coffee';

-- Veg Fried Rice → Lunch
UPDATE public.menu_items 
SET category_id = '4c6b8516-6a31-4204-ab49-f4426b64d7a7',
    allergen_ids = ARRAY[]::uuid[],
    allergen_info = 'No major allergens'
WHERE name = 'Veg Fried Rice';

-- Chole Bhature → Lunch, Gluten
UPDATE public.menu_items 
SET category_id = '4c6b8516-6a31-4204-ab49-f4426b64d7a7',
    allergen_ids = ARRAY['9ea19659-dc34-4008-9e30-b88d48e3df91']::uuid[],
    allergen_info = 'Contains gluten from wheat flour (bhature)'
WHERE name = 'Chole Bhature';

-- Idli → Breakfast
UPDATE public.menu_items 
SET category_id = '5c3897ea-b995-499a-8f05-4a9eaed5f454',
    allergen_ids = ARRAY[]::uuid[],
    allergen_info = 'No major allergens'
WHERE name = 'Idlli';