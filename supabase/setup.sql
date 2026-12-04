-- =====================================================================================
-- NGE-KOST — SETUP DATABASE LENGKAP (satu kali tempel)
-- Supabase Dashboard -> SQL Editor -> New query -> tempel SELURUH isi berkas ini -> Run.
-- Aman dijalankan berulang (semua perintah idempotent): tabel yang sudah ada dibiarkan, kebijakan dibuat ulang.
-- Isi: schema.sql (Kost + dashboard admin + LiveOps). Nge-Warnet sengaja tidak disertakan (ditunda).
-- Setelah Run, buka /admin/ -> tab Sistem: semua 14 tabel harus berstatus ada.
-- =====================================================================================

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
  category text not null check (category in ('net_worth', 'challenge', 'weekly')),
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

-- Player Meta (Absen Harian lintas perangkat)
create table if not exists public.player_meta (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  daily_reward jsonb not null default '{"lastClaimDate":"","streak":0,"totalClaimed":0}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.player_meta enable row level security;


-- ============================================================
-- Dashboard admin: kehadiran pemain, aktivitas harian, pengumuman, laporan, blokir
-- Semua tabel di bawah HANYA diakses lewat Vercel Serverless API (service_role); RLS aktif tanpa kebijakan = tertutup untuk klien.
-- ============================================================

create table if not exists public.presence (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  last_seen timestamptz not null default now(),
  game_day integer not null default 0,
  client_version text not null default '',
  platform text not null default ''
);
create index if not exists idx_presence_last_seen on public.presence (last_seen desc);

create table if not exists public.activity_days (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  pings integer not null default 1,
  primary key (user_id, day)
);
create index if not exists idx_activity_day on public.activity_days (day);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'info' check (kind in ('info', 'warn', 'maintenance')),
  message text not null check (char_length(message) between 1 and 400),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  username text not null default '',
  message text not null default '' check (char_length(message) <= 2000),
  diagnostics text not null default '' check (char_length(diagnostics) <= 6000),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);
create index if not exists idx_reports_status on public.reports (status, created_at desc);

create table if not exists public.bans (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  reason text not null default '',
  created_at timestamptz not null default now()
);

alter table public.presence enable row level security;
alter table public.activity_days enable row level security;
alter table public.announcements enable row level security;
alter table public.reports enable row level security;
alter table public.bans enable row level security;

-- ============================================================
-- LiveOps & Kekuasaan Admin: hadiah real-time, kode redeem, event global, audit log
-- ============================================================

create table if not exists public.admin_gifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  cash bigint not null default 0,
  xp integer not null default 0,
  bless boolean not null default false,
  clear_loans boolean not null default false,
  message text not null default '' check (char_length(message) <= 500),
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_admin_gifts_pending on public.admin_gifts (user_id, created_at) where claimed_at is null;

create table if not exists public.redeem_codes (
  code text primary key check (char_length(code) between 3 and 24),
  cash bigint not null default 0,
  xp integer not null default 0,
  bless boolean not null default false,
  max_uses integer not null default 100,
  used_count integer not null default 0,
  note text not null default '' check (char_length(note) <= 200),
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.redeem_claims (
  code text not null references public.redeem_codes(code) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key (code, user_id)
);

create table if not exists public.live_config (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_logs (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  target text not null default '',
  detail text not null default '' check (char_length(detail) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists idx_admin_logs_created on public.admin_logs (created_at desc);

alter table public.admin_gifts enable row level security;
alter table public.redeem_codes enable row level security;
alter table public.redeem_claims enable row level security;
alter table public.live_config enable row level security;
alter table public.admin_logs enable row level security;

-- ============================================================
-- Pengamanan: data meta hanya ditulis server + pembatas kecepatan tahan lintas instance
-- ============================================================

-- player_meta (absen harian, jatah bonus kunjungan, jempol, buku tamu) kini HANYA bisa DIBACA pemiliknya.
-- Penulisan dilakukan server (service_role, melewati RLS) agar jatah tidak bisa direset sendiri oleh pemain.
drop policy if exists "player_meta_owner_all" on public.player_meta;
drop policy if exists "player_meta_owner_select" on public.player_meta;
create policy "player_meta_owner_select" on public.player_meta
  for select using (auth.uid() = user_id);

create table if not exists public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 0
);
alter table public.rate_limits enable row level security;

-- true = masih boleh; false = melewati batas. Atomik (satu pernyataan upsert).
create or replace function public.rate_hit(p_key text, p_window_seconds integer, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hits integer;
begin
  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning r.hits into v_hits;
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;
  return v_hits <= p_max;
end;
$$;

revoke all on function public.rate_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_hit(text, integer, integer) to service_role;

-- ============================================================
-- Analitik perilaku pemain (ringan, tanpa pelacak pihak ketiga) — hanya ditulis/dibaca server
-- ============================================================
create table if not exists public.game_events (
  id bigserial primary key,
  user_id uuid references public.profiles(id) on delete set null,
  name text not null check (char_length(name) between 1 and 40),
  props jsonb not null default '{}'::jsonb,
  day integer not null default 0,
  version text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_game_events_name_time on public.game_events (name, created_at desc);
create index if not exists idx_game_events_user on public.game_events (user_id, created_at desc);
alter table public.game_events enable row level security;

-- ============================================================
-- Pengingat harian (Web Push): langganan perangkat, hanya diakses server
-- ============================================================
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  last_sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_push_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;

-- Pembersihan fitur Warisan (dihapus): buang entri peringkat Warisan lama dan kolom arsip warisan bila ada.
delete from public.leaderboard_entries where category = 'legacy_score';
alter table if exists public.player_meta drop column if exists legacy_archive;

-- ============================================================
-- Sistem Berlian (💎) & Webhook Saweria (anti-duplikat + audit admin)
-- ============================================================
alter table if exists public.admin_gifts add column if not exists diamonds integer not null default 0;
alter table if exists public.redeem_codes add column if not exists diamonds integer not null default 0;

create table if not exists public.saweria_donations (
  id text primary key,
  donator_name text not null default '',
  donator_email text not null default '',
  amount_raw integer not null default 0,
  cut integer not null default 0,
  message text not null default '',
  diamonds integer not null default 0,
  matched_user_id uuid references public.profiles(id) on delete set null,
  matched_username text not null default '',
  status text not null default 'unmatched' check (status in ('delivered', 'unmatched', 'test')),
  gift_id uuid references public.admin_gifts(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_saweria_created on public.saweria_donations (created_at desc);
create index if not exists idx_saweria_status on public.saweria_donations (status, created_at desc);
alter table public.saweria_donations enable row level security;
