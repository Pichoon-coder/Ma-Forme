-- Bascule : rythme de perte et part du sport dans le budget calories
alter table public.profils add column if not exists rythme_perte numeric default 0.5;
alter table public.profils add column if not exists part_sport integer default 100;
