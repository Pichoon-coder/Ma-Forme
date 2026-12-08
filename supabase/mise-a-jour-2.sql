-- =====================================================================
--  MISE À JOUR 2 : inscription avec code d'invitation + rappels
--  À coller dans Supabase : SQL Editor > New query > Run
--  ⚠️ Change le code d'invitation à la ligne marquée ★ avant de lancer
-- =====================================================================

-- ---------- Réglages privés (invisibles depuis l'appli) ----------
create table if not exists public.reglages_prives (cle text primary key, valeur text);
alter table public.reglages_prives enable row level security;   -- aucune règle = personne n'y accède via l'appli
revoke all on public.reglages_prives from anon, authenticated;

insert into public.reglages_prives (cle, valeur) values
  ('code_invitation', 'A-CHANGER'),                         -- ★ ton code d'invitation, EN MAJUSCULES (ne le publie jamais ici)
  ('cron_secret', replace(gen_random_uuid()::text, '-', ''))
on conflict (cle) do nothing;

-- ---------- Inscription : vérifie le code d'invitation ----------
create or replace function public.verifier_code_invitation() returns trigger
language plpgsql security definer set search_path = public as $$
declare attendu text;
begin
  select valeur into attendu from public.reglages_prives where cle = 'code_invitation';
  if attendu is null or attendu = '' then return new; end if;   -- code vide = inscription libre
  if coalesce(new.raw_user_meta_data->>'code_invitation', '') <> attendu then
    raise exception 'CODE_INVITATION_INVALIDE';
  end if;
  return new;
end $$;
drop trigger if exists verifier_code_invitation on auth.users;
create trigger verifier_code_invitation before insert on auth.users
  for each row execute function public.verifier_code_invitation();

-- ---------- Réglages des rappels dans le profil ----------
alter table public.profils
  add column if not exists fuseau text default 'Europe/Paris',
  add column if not exists rappel_sport boolean default false,
  add column if not exists rappel_sport_semaine text default '17:15',
  add column if not exists rappel_sport_weekend text default '09:00',
  add column if not exists rappel_pesee boolean default false,
  add column if not exists rappel_pesee_heure text default '08:00',
  add column if not exists rappel_sport_envoye date,
  add column if not exists rappel_pesee_envoye date;

-- ---------- Appareils abonnés aux notifications ----------
create table if not exists public.abonnements_push (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  appareil text,
  created_at timestamptz default now()
);
alter table public.abonnements_push enable row level security;
drop policy if exists "abonnements perso" on public.abonnements_push;
create policy "abonnements perso" on public.abonnements_push
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.abonnements_push to authenticated;

-- ---------- Planificateur : appelle la fonction « rappels » toutes les 5 min ----------
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('rappels-ma-forme') where exists (select 1 from cron.job where jobname = 'rappels-ma-forme');
select cron.schedule('rappels-ma-forme', '*/5 * * * *', $job$
  select net.http_post(
    url := 'https://maebasyyfdueqtzkonie.supabase.co/functions/v1/rappels',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron-secret', (select valeur from public.reglages_prives where cle = 'cron_secret')),
    body := '{}'::jsonb
  );
$job$);

-- ---------- Correctif : droits du serveur (fonction « rappels ») ----------
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
