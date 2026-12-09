-- =====================================================================
-- Hatırlatıcılar + Web Push abonelikleri (yalnızca YENİ kısım)
-- Supabase Dashboard > SQL Editor içinde çalıştırın. Tekrar çalıştırmak güvenlidir.
-- (Aynı içerik supabase-schema.sql dosyasına da eklenmiştir.)
-- =====================================================================

-- Saatli hatırlatıcılar (Web Push ile gönderilir)
create table if not exists public.reminders (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 120),
  remind_at    text not null check (remind_at ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),  -- 'HH:MM', kullanıcının yerel saati
  days         smallint[] not null default '{0,1,2,3,4,5,6}',  -- 0 = Pazartesi … 6 = Pazar
  enabled      boolean not null default true,
  timezone     text not null default 'Europe/Istanbul',          -- IANA saat dilimi
  last_sent_on date,                                             -- aynı gün ikinci kez gönderilmesin
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Cihaz bazlı Web Push abonelikleri (her tarayıcı/telefon bir satır)
create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_reminders_enabled on public.reminders (enabled, remind_at);
create index if not exists idx_push_subs_user    on public.push_subscriptions (user_id);

-- RLS: her kullanıcı yalnızca kendi kayıtlarını görür/değiştirir
do $$
declare
  t text;
begin
  foreach t in array array['reminders','push_subscriptions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%s_select" on public.%I', t, t);
    execute format('drop policy if exists "%s_insert" on public.%I', t, t);
    execute format('drop policy if exists "%s_update" on public.%I', t, t);
    execute format('drop policy if exists "%s_delete" on public.%I', t, t);
    execute format('create policy "%s_select" on public.%I for select to authenticated using (user_id = auth.uid())', t, t);
    execute format('create policy "%s_insert" on public.%I for insert to authenticated with check (user_id = auth.uid())', t, t);
    execute format('create policy "%s_update" on public.%I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t, t);
    execute format('create policy "%s_delete" on public.%I for delete to authenticated using (user_id = auth.uid())', t, t);
  end loop;
end $$;

-- Realtime: hatırlatıcılar cihazlar arası anlık senkron
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'reminders'
  ) then
    alter publication supabase_realtime add table public.reminders;
  end if;
end $$;
