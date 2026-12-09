-- =====================================================================
-- Yaşam Asistanı — Supabase Şeması
-- Supabase Dashboard > SQL Editor içinde TEK SEFERDE çalıştırın.
-- Tekrar çalıştırılabilir (idempotent) olacak şekilde yazılmıştır.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- 0) KALDIRILAN MODÜL: Bütçe
--    Daha önce oluşturulmuş bütçe tablolarını (ve içindeki veriyi) siler.
-- ---------------------------------------------------------------------
drop table if exists public.transactions cascade;
drop table if exists public.fixed_expenses cascade;

-- ---------------------------------------------------------------------
-- 1) TABLOLAR
-- ---------------------------------------------------------------------

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  seeded      boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Günlük olumlama & şükür
create table if not exists public.daily_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date        date not null,
  affirmation text not null default '',
  gratitude   text not null default '',
  updated_at  timestamptz not null default now(),
  unique (user_id, date)
);

-- Hızlı notlar (scratchpad)
create table if not exists public.scratch_notes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date        date not null,
  text        text not null,
  done        boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Alışkanlıklar
create table if not exists public.habits (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name          text not null,
  kind          text not null check (kind in ('streak', 'weekly')),
  weekly_target int  not null default 3 check (weekly_target between 1 and 7),
  streak_start  date not null default current_date,
  sort_order    int  not null default 0,
  archived      boolean not null default false,
  created_at    timestamptz not null default now()
);

create table if not exists public.habit_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  habit_id   uuid not null references public.habits(id) on delete cascade,
  date       date not null,
  created_at timestamptz not null default now(),
  unique (habit_id, date)
);

create table if not exists public.habit_resets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  habit_id   uuid not null references public.habits(id) on delete cascade,
  date       date not null,
  days       int  not null default 0,          -- sıfırlanmadan önceki seri uzunluğu
  note       text not null default '',
  created_at timestamptz not null default now()
);

-- Vücut ağırlığı
create table if not exists public.body_weights (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date       date not null,
  weight_kg  numeric(5,2) not null check (weight_kg > 0),
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

-- Antrenman şablonları
create table if not exists public.workout_templates (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null,
  sort_order int  not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.template_exercises (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  template_id uuid not null references public.workout_templates(id) on delete cascade,
  name        text not null,
  target_sets int  not null default 3,
  target_reps text not null default '8-10',
  form_note   text not null default '',
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.workout_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  template_id uuid not null references public.workout_templates(id) on delete cascade,
  date        date not null,
  note        text not null default '',
  created_at  timestamptz not null default now()
);

create table if not exists public.session_exercises (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id  uuid not null references public.workout_sessions(id) on delete cascade,
  exercise_id uuid not null references public.template_exercises(id) on delete cascade,
  weight_kg   numeric(6,2) not null default 0,
  reps        int[] not null default '{}',
  created_at  timestamptz not null default now(),
  unique (session_id, exercise_id)
);

-- Beslenme
create table if not exists public.meals (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date       date not null,
  name       text not null default '',
  note       text not null default '',
  photo_path text,
  tags       text[] not null default '{}',
  created_at timestamptz not null default now()
);

-- Genel Kültür: günlük mikro-öğrenme kartı (kullanıcı + gün başına tek kayıt)
create table if not exists public.daily_culture_logs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date           date not null,
  topic_id       text not null,                 -- src/data/generalKnowledgeTopics.ts içindeki id
  topic_title    text not null default '',      -- arşiv/arama için anlık kopya
  topic_category text not null default '',
  scratched      boolean not null default false,
  scratched_at   timestamptz,
  note           text not null default '',      -- "Bugün Ne Öğrendim?"
  learned        boolean not null default false,
  learned_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (user_id, date)
);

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

-- daily_culture_logs daha önce FARKLI bir yapıyla oluşturulduysa: veriyi silmeden uyumlu hale getir
alter table public.daily_culture_logs add column if not exists date           date;
alter table public.daily_culture_logs add column if not exists topic_title    text not null default '';
alter table public.daily_culture_logs add column if not exists topic_category text not null default '';
alter table public.daily_culture_logs add column if not exists scratched      boolean not null default false;
alter table public.daily_culture_logs add column if not exists scratched_at   timestamptz;
alter table public.daily_culture_logs add column if not exists note           text not null default '';
alter table public.daily_culture_logs add column if not exists learned        boolean not null default false;
alter table public.daily_culture_logs add column if not exists learned_at     timestamptz;
alter table public.daily_culture_logs add column if not exists created_at     timestamptz not null default now();
alter table public.daily_culture_logs add column if not exists updated_at     timestamptz not null default now();

do $$
declare
  r record;
begin
  -- topic_id metin olmalı (ör. 'tech-01')
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'daily_culture_logs'
             and column_name = 'topic_id' and data_type <> 'text') then
    alter table public.daily_culture_logs alter column topic_id type text using topic_id::text;
  end if;

  -- id için varsayılan uuid üretimi
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'daily_culture_logs'
             and column_name = 'id' and data_type = 'uuid' and column_default is null) then
    alter table public.daily_culture_logs alter column id set default gen_random_uuid();
  end if;
  alter table public.daily_culture_logs alter column user_id set default auth.uid();

  -- Eski kayıtların tarihini oluşturulma zamanından doldur
  update public.daily_culture_logs set date = created_at::date where date is null;
  alter table public.daily_culture_logs alter column date set not null;

  -- Eski "category" kolonu varsa kategori bilgisini taşı
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'daily_culture_logs' and column_name = 'category') then
    execute 'update public.daily_culture_logs set topic_category = category::text where topic_category = '''' and category is not null';
  end if;

  -- Uygulamanın doldurmadığı, varsayılanı olmayan zorunlu eski kolonları gevşet (veri silinmez)
  for r in
    select column_name from information_schema.columns
    where table_schema = 'public' and table_name = 'daily_culture_logs'
      and is_nullable = 'NO' and column_default is null
      and column_name not in ('id', 'user_id', 'date', 'topic_id')
  loop
    execute format('alter table public.daily_culture_logs alter column %I drop not null', r.column_name);
  end loop;

  -- Eski "is_revealed" kolonu varsa kazınma durumunu taşı
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'daily_culture_logs' and column_name = 'is_revealed') then
    execute 'update public.daily_culture_logs set scratched = true where is_revealed is true and scratched = false';
  end if;

  -- (user_id, date) dışındaki eski TEKİL kısıt/indeksleri kaldır: "duplicate key value violates unique constraint"
  -- hatalarının kaynağı bunlardır; upsert yalnızca (user_id, date) çakışmasını yakalayabilir. Veri silinmez.
  for r in
    select con.conname from pg_constraint con
    where con.conrelid = 'public.daily_culture_logs'::regclass
      and con.contype = 'u'
      and replace(pg_get_constraintdef(con.oid), ' ', '') <> 'UNIQUE(user_id,date)'
  loop
    execute format('alter table public.daily_culture_logs drop constraint %I', r.conname);
  end loop;
  for r in
    select i.indexname from pg_indexes i
    where i.schemaname = 'public' and i.tablename = 'daily_culture_logs'
      and i.indexdef ilike 'create unique index%'
      and i.indexdef not ilike '%(user_id, date)%'
      and not exists (select 1 from pg_constraint c where c.conrelid = 'public.daily_culture_logs'::regclass and c.conname = i.indexname)
  loop
    execute format('drop index public.%I', r.indexname);
  end loop;

  -- Aynı kullanıcı + aynı gün için birden fazla eski kayıt varsa: en eskisini bırak, diğerlerini sil
  -- (aksi halde aşağıdaki tekil indeks oluşturulamaz)
  delete from public.daily_culture_logs a
  using public.daily_culture_logs b
  where a.user_id = b.user_id and a.date = b.date
    and (coalesce(a.created_at, 'epoch'::timestamptz), a.id::text) > (coalesce(b.created_at, 'epoch'::timestamptz), b.id::text);

  -- Kullanıcı + gün başına tek kart
  if not exists (
    select 1 from pg_indexes
    where schemaname = 'public' and tablename = 'daily_culture_logs'
      and indexdef ilike 'create unique index%' and indexdef ilike '%(user_id, date)%'
  ) then
    create unique index daily_culture_logs_user_date_key on public.daily_culture_logs (user_id, date);
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2) İNDEKSLER
-- ---------------------------------------------------------------------
create index if not exists idx_scratch_user_date   on public.scratch_notes (user_id, date);
create index if not exists idx_habits_user         on public.habits (user_id, sort_order);
create index if not exists idx_habit_logs_user     on public.habit_logs (user_id, date);
create index if not exists idx_habit_resets_user   on public.habit_resets (user_id, date);
create index if not exists idx_weights_user_date   on public.body_weights (user_id, date);
create index if not exists idx_templates_user      on public.workout_templates (user_id, sort_order);
create index if not exists idx_tex_template        on public.template_exercises (template_id, sort_order);
create index if not exists idx_sessions_user_date  on public.workout_sessions (user_id, date);
create index if not exists idx_sex_session         on public.session_exercises (session_id);
create index if not exists idx_meals_user_date     on public.meals (user_id, date);
create index if not exists idx_culture_user_date   on public.daily_culture_logs (user_id, date);
create index if not exists idx_culture_user_topic  on public.daily_culture_logs (user_id, topic_id);
create index if not exists idx_reminders_enabled   on public.reminders (enabled, remind_at);
create index if not exists idx_push_subs_user      on public.push_subscriptions (user_id);

-- ---------------------------------------------------------------------
-- 3) RLS — her kullanıcı yalnızca kendi verisini görür/değiştirir
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
drop policy if exists "profiles_own" on public.profiles;
create policy "profiles_own" on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

do $$
declare
  t text;
  tables text[] := array[
    'daily_entries','scratch_notes','habits','habit_logs','habit_resets',
    'body_weights','workout_templates','template_exercises','workout_sessions',
    'session_exercises','meals','daily_culture_logs','reminders','push_subscriptions'
  ];
begin
  foreach t in array tables loop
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

-- ---------------------------------------------------------------------
-- 4) STORAGE — meal-photos (private) bucket + politikalar
--    Dosya yolu: {user_id}/{uuid}.jpg
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('meal-photos', 'meal-photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "meal_photos_select" on storage.objects;
drop policy if exists "meal_photos_insert" on storage.objects;
drop policy if exists "meal_photos_update" on storage.objects;
drop policy if exists "meal_photos_delete" on storage.objects;

create policy "meal_photos_select" on storage.objects for select to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "meal_photos_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "meal_photos_update" on storage.objects for update to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "meal_photos_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'meal-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------
-- 5) İLK AÇILIŞ VERİSİ (seed) — Upper/Lower şablonu + 2 alışkanlık
-- ---------------------------------------------------------------------
create or replace function public.seed_user_data(p_uid uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_already boolean;
  t_ua uuid; t_la uuid; t_ub uuid; t_lb uuid;
begin
  insert into public.profiles (id) values (p_uid) on conflict (id) do nothing;
  select seeded into v_already from public.profiles where id = p_uid for update;
  if v_already then
    return;
  end if;

  insert into public.workout_templates (user_id, name, sort_order) values (p_uid, 'Upper A', 0) returning id into t_ua;
  insert into public.workout_templates (user_id, name, sort_order) values (p_uid, 'Lower A', 1) returning id into t_la;
  insert into public.workout_templates (user_id, name, sort_order) values (p_uid, 'Upper B', 2) returning id into t_ub;
  insert into public.workout_templates (user_id, name, sort_order) values (p_uid, 'Lower B', 3) returning id into t_lb;

  insert into public.template_exercises (user_id, template_id, name, target_sets, target_reps, form_note, sort_order) values
    (p_uid, t_ua, 'Bench Press',            3, '6-8',   'Kürek kemiklerini sık, ayaklar sabit.', 0),
    (p_uid, t_ua, 'Barbell Row',            3, '8-10',  'Gövde 45°, dirsekleri arkaya çek.', 1),
    (p_uid, t_ua, 'Overhead Press',         3, '8-10',  'Karın sıkı, belini bükme.', 2),
    (p_uid, t_ua, 'Lat Pulldown',           3, '10-12', 'Göğse çek, kontrollü bırak.', 3),
    (p_uid, t_ua, 'Biceps Curl',            2, '10-12', '', 4),

    (p_uid, t_la, 'Squat',                  3, '6-8',   'Diz parmak ucu yönünde, kalça paralele.', 0),
    (p_uid, t_la, 'Romanian Deadlift',      3, '8-10',  'Sırt düz, kalçadan menteşe.', 1),
    (p_uid, t_la, 'Leg Press',              3, '10-12', '', 2),
    (p_uid, t_la, 'Leg Curl',               3, '10-12', '', 3),
    (p_uid, t_la, 'Calf Raise',             3, '12-15', 'Tepede 1 sn bekle.', 4),

    (p_uid, t_ub, 'Incline Dumbbell Press', 3, '8-10',  '', 0),
    (p_uid, t_ub, 'Pull Up',                3, '6-10',  'Tam açılış, göğsü bara yaklaştır.', 1),
    (p_uid, t_ub, 'Seated Cable Row',       3, '10-12', '', 2),
    (p_uid, t_ub, 'Lateral Raise',          3, '12-15', 'Hafif ağırlık, omuz kaldırma.', 3),
    (p_uid, t_ub, 'Triceps Pushdown',       2, '10-12', '', 4),

    (p_uid, t_lb, 'Deadlift',               3, '4-6',   'Bar bacağa yakın, nefesi tut.', 0),
    (p_uid, t_lb, 'Bulgarian Split Squat',  3, '8-10',  '', 1),
    (p_uid, t_lb, 'Hip Thrust',             3, '8-12',  'Tepede kalçayı sık.', 2),
    (p_uid, t_lb, 'Leg Extension',          3, '12-15', '', 3),
    (p_uid, t_lb, 'Plank',                  3, '45 sn', '', 4);

  insert into public.habits (user_id, name, kind, weekly_target, streak_start, sort_order) values
    (p_uid, 'Şekersiz gün',          'streak', 7, current_date, 0),
    (p_uid, 'İngilizce çalış',       'weekly', 4, current_date, 1);

  update public.profiles set seeded = true where id = p_uid;
end $$;

-- Yeni kullanıcı kaydolduğunda otomatik seed
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.seed_user_data(new.id);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Trigger'dan önce açılmış hesaplar için istemcinin çağırdığı RPC
create or replace function public.seed_my_data()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Oturum gerekli';
  end if;
  perform public.seed_user_data(auth.uid());
end $$;

revoke all on function public.seed_user_data(uuid) from public, anon, authenticated;
revoke all on function public.seed_my_data() from public, anon;
grant execute on function public.seed_my_data() to authenticated;

-- ---------------------------------------------------------------------
-- 6) REALTIME — cihazlar arası anlık senkron
-- ---------------------------------------------------------------------
do $$
declare
  t text;
  tables text[] := array[
    'daily_entries','scratch_notes','habits','habit_logs','habit_resets',
    'body_weights','workout_templates','template_exercises','workout_sessions',
    'session_exercises','meals','daily_culture_logs','reminders'
  ];
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array tables loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
