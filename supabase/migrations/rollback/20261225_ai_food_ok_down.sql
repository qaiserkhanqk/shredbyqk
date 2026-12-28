-- Reverses 20261225_ai_food_ok.sql. Redeploy the previous food function first, or photo reading stops (the gate reads this column).
alter table public.profiles drop column if exists ai_food_ok;
