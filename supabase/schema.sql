-- Skema database PostgreSQL & Row Level Security (RLS) untuk Nge Kost (Vercel + Supabase)
-- Jalankan isi berkas ini di Supabase Dashboard -> SQL Editor.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (char_length(username) between 2 and 24),
  title text not null default 'Juragan',
  city_id text not null default 'bandung',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cloud_saves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  slot text not null check (slot in ('auto', '1', '2', '3')),
  kost_name text not null,
  city_id text not null default 'bandung',
  game_date text not null,
  elapsed_days integer not null default 0,
  net_worth bigint not null default 0,
  save_version integer not null,
  state_json jsonb not null,
  updated_at timestamptz not null default now(),
  unique (user_id, slot)
);

create table if not exists public.leaderboard_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  username text not null,
  category text not null check (category in ('net_worth', 'legacy_score', 'challenge', 'weekly')),
  scope_key text not null default 'all',
  kost_name text not null,
  city_id text not null default 'bandung',
  score bigint not null,
  elapsed_days integer not null,
  level integer not null default 1,
  reputation integer not null default 50,
  verified boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, category, scope_key)
);

create index if not exists idx_lb_cat_scope_score
  on public.leaderboard_entries (category, scope_key, score desc);

create unique index if not exists idx_profiles_username_lower
  on public.profiles (lower(username));

-- Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.cloud_saves enable row level security;
alter table public.leaderboard_entries enable row level security;

-- Profil: terbaca publik, hanya pemilik yang boleh mengubah
drop policy if exists "profiles_select_public" on public.profiles;
create policy "profiles_select_public" on public.profiles
  for select using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);

-- Cloud Saves: khusus pemilik akun saja
drop policy if exists "cloud_saves_owner_all" on public.cloud_saves;
create policy "cloud_saves_owner_all" on public.cloud_saves
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Leaderboard: baca publik; tulis HANYA lewat Vercel Serverless API (service_role key) setelah validasi anti-cheat
drop policy if exists "leaderboard_select_public" on public.leaderboard_entries;
create policy "leaderboard_select_public" on public.leaderboard_entries
  for select using (true);
