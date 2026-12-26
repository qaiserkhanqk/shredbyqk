-- 25 Dec 2026 (Brief 01 section 2B): the person's yes/no to food AI (photos, meal text, menu and label photos, voice
-- clips written down), so the SERVER can refuse without it. Until now this yes lived only on the phone (js/foodcloud.js).
-- false = never asked or refused: the food servers send nothing to an AI service for this person.
-- Order of rollout: run this, ship the app version that sends the answer (js/foodcloud.js syncFoodConsent), THEN deploy
-- the food function. Deploying the function first stops photo reading for everyone until the app has sent their answer.
-- NOT RUN by this change. Reverse: supabase/migrations/rollback/20261225_ai_food_ok_down.sql
alter table public.profiles add column if not exists ai_food_ok boolean not null default false;
