-- =====================================================================
--  MISE À JOUR 3 : suivi des repas et des calories
--  À coller dans Supabase : SQL Editor > New query > Run
-- =====================================================================

-- Réglages calories dans le profil
alter table public.profils
  add column if not exists activite_quotidienne text default 'assis',  -- assis | debout | physique
  add column if not exists objectif_kcal int;                          -- vide = calcul automatique

-- Aliments mangés (valeurs pour 100 g gardées pour pouvoir les réutiliser)
create table if not exists public.repas_entrees (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  date date not null,
  repas text not null,            -- petit_dej | dejeuner | diner | collation
  source text,                    -- ciqual | off (Open Food Facts) | rapide
  code text,
  nom text not null,
  quantite_g numeric,
  kcal numeric not null,
  proteines numeric, glucides numeric, lipides numeric,
  kcal100 numeric, prot100 numeric, gluc100 numeric, lip100 numeric,
  portion_g numeric, portion_label text,
  created_at timestamptz default now()
);
create index if not exists repas_entrees_jour on public.repas_entrees (user_id, date);

-- Aliments favoris
create table if not exists public.aliments_favoris (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  cle text not null,              -- source:code
  source text, code text, nom text not null,
  kcal100 numeric, prot100 numeric, gluc100 numeric, lip100 numeric,
  portion_g numeric, portion_label text,
  created_at timestamptz default now(),
  unique (user_id, cle)
);

-- Activités libres (marche, vélo, jardinage…)
create table if not exists public.activites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  date date not null,
  type text, nom text not null,
  minutes int not null,
  met numeric not null,
  created_at timestamptz default now()
);

alter table public.repas_entrees enable row level security;
alter table public.aliments_favoris enable row level security;
alter table public.activites enable row level security;

drop policy if exists "repas perso" on public.repas_entrees;
create policy "repas perso" on public.repas_entrees for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "favoris perso" on public.aliments_favoris;
create policy "favoris perso" on public.aliments_favoris for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "activites perso" on public.activites;
create policy "activites perso" on public.activites for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on public.repas_entrees, public.aliments_favoris, public.activites to authenticated;
grant all on public.repas_entrees, public.aliments_favoris, public.activites to service_role;
