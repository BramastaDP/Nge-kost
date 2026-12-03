-- Tambahan skema untuk Nge-Warnet (jalankan di Supabase Dashboard -> SQL Editor, SETELAH schema.sql).
-- Peringkat Nge-Warnet memakai tabel leaderboard_entries yang sudah ada (category 'challenge', scope_key 'warnet:all'),
-- jadi hanya Cloud Save yang butuh tabel baru.

create table if not exists public.warnet_saves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  slot text not null check (slot in ('auto', '1', '2', '3')),
  name text not null,
  day integer not null default 1,
  cash bigint not null default 0,
  state_json jsonb not null,
  updated_at timestamptz not null default now(),
  unique (user_id, slot)
);

alter table public.warnet_saves enable row level security;

drop policy if exists "warnet_saves_owner_all" on public.warnet_saves;
create policy "warnet_saves_owner_all" on public.warnet_saves
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
