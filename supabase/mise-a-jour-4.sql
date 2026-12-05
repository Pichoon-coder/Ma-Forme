-- =====================================================================
--  MISE À JOUR 4 : rappels de repas
--  À coller dans Supabase : SQL Editor > New query > Run
-- =====================================================================
alter table public.profils
  add column if not exists rappel_pdj boolean default false,
  add column if not exists rappel_pdj_heure text default '08:30',
  add column if not exists rappel_pdj_envoye date,
  add column if not exists rappel_dej boolean default false,
  add column if not exists rappel_dej_heure text default '13:00',
  add column if not exists rappel_dej_envoye date,
  add column if not exists rappel_din boolean default false,
  add column if not exists rappel_din_heure text default '20:00',
  add column if not exists rappel_din_envoye date;
