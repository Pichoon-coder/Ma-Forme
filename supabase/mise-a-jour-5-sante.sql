-- =====================================================================
--  MISE À JOUR 5 : import des données de l'app Santé (montre)
--  À coller dans Supabase : SQL Editor > New query > Run
--  (demande la mise à jour 3 « repas » déjà faite : table activites)
-- =====================================================================

-- Clé personnelle qui relie le raccourci iPhone au compte
alter table public.profils add column if not exists cle_sante text;
create unique index if not exists profils_cle_sante on public.profils (cle_sante) where cle_sante is not null;

-- Activités venant de la montre (une ligne par jour, remplacée à chaque envoi)
alter table public.activites
  add column if not exists source text,
  add column if not exists ext_id text;

-- Totaux du jour envoyés par le raccourci
create table if not exists public.sante_jour (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  date date not null,
  pas int,
  kcal_actives int,
  minutes_exercice int,
  maj timestamptz default now(),
  primary key (user_id, date)
);
alter table public.sante_jour enable row level security;
drop policy if exists "sante perso" on public.sante_jour;
create policy "sante perso" on public.sante_jour for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.sante_jour to authenticated;
grant all on public.sante_jour to service_role;
