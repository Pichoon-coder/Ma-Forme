-- =====================================================================
--  À coller dans Supabase : SQL Editor > New query > Run
--  Crée les tables et les règles de sécurité (chacun ne voit QUE ses données)
-- =====================================================================

create table if not exists public.profils (
  id uuid primary key references auth.users on delete cascade,
  prenom text,
  sexe text,                       -- 'homme' | 'femme'
  date_naissance date,
  taille_cm numeric not null,
  poids_depart numeric not null,
  date_depart date not null,
  poids_objectif numeric not null,
  jour_pesee int default 1,        -- 0 = dimanche ... 6 = samedi
  niveau text default 'sedentaire',-- sedentaire | debutant | intermediaire | confirme
  limitations text[] default '{}', -- genoux | dos | epaules | poignets
  lieu text default 'maison',      -- maison | salle
  materiel_maison text[] default '{}',
  materiel_salle text[] default '{}',
  jours_sport int[] default '{1,3,5}',
  duree_seance int default 45,
  programme_debut date default current_date,
  palier int default 0,
  palier_maj date,
  created_at timestamptz default now()
);

create table if not exists public.pesees (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  date date not null,
  poids numeric not null,
  tour_taille numeric,
  note text,
  unique (user_id, date)
);

create table if not exists public.seances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  date date not null,
  lieu text,
  type text,
  contenu jsonb,
  terminee boolean default false,
  ressenti int,                    -- 1 trop facile ... 5 trop dur
  douleur boolean default false,
  duree_min int,
  note text,
  unique (user_id, date)
);

alter table public.profils enable row level security;
alter table public.pesees  enable row level security;
alter table public.seances enable row level security;

drop policy if exists "profil perso" on public.profils;
create policy "profil perso" on public.profils
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "pesees perso" on public.pesees;
create policy "pesees perso" on public.pesees
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "seances perso" on public.seances;
create policy "seances perso" on public.seances
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
