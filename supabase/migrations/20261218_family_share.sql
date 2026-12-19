-- Family history shared with the coach (department finding F1, 18 Dec 2026). Condition names only, and only after the
-- client approved a preview in the app (js/family.js sharePreview / approveShare). Shape: { at, conditions: [text] }.
-- Never which relative, side, type or age, and no free text. null when nothing is shared or the client withdrew.
-- Readable by the client and their linked coach through the existing profiles policies ("coach reads clients").
alter table public.profiles add column if not exists family_share jsonb;
