-- FITGEN AI schema. Run once from the Supabase SQL Editor.
-- All account-specific tables enforce per-user access through RLS.
create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  age int check (age between 10 and 110),
  height_cm int check (height_cm between 50 and 260),
  weight_kg numeric(6,2) check (weight_kg between 10 and 500),
  gender text,
  activity_level text,
  experience text,
  goal text,
  body_desc text,
  limitations text,
  medical text,
  diet text,
  allergies text,
  location text,
  equipment text[] not null default '{}',
  days_per_week int check (days_per_week between 2 and 6),
  minutes int check (minutes between 15 and 240),
  preferred_time text,
  training_days text[] not null default '{}',
  aspirational_weight text,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.fitness_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  goal text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workout_plans (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists workout_plans_user_created_idx on public.workout_plans(user_id, created_at desc);

create table if not exists public.workout_days (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id text not null references public.workout_plans(id) on delete cascade,
  day_order int not null default 0,
  day_name text not null,
  title text not null,
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists workout_days_user_plan_idx on public.workout_days(user_id, plan_id);

-- Exercise catalogue is public, curated app content (no private user fields).
create table if not exists public.exercises (
  id text primary key,
  uz_name text not null,
  en_name text not null,
  muscle text not null,
  equipment text[] not null default '{}',
  difficulty text,
  image_url text,
  technique jsonb not null default '[]'::jsonb,
  mistakes jsonb not null default '[]'::jsonb,
  safety text
);

create table if not exists public.workout_logs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_day_id text not null,
  exercise_id text not null,
  weight_used text,
  reps_done text,
  done boolean not null default false,
  log_date date not null default current_date,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists workout_logs_user_date_idx on public.workout_logs(user_id, log_date desc);

create table if not exists public.nutrition_plans (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists nutrition_plans_user_created_idx on public.nutrition_plans(user_id, created_at desc);

create table if not exists public.progress_records (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  weight_kg numeric(6,2) not null check (weight_kg between 10 and 500),
  height_cm int not null check (height_cm between 50 and 260),
  note text,
  record_date date not null default current_date,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists progress_records_user_date_idx on public.progress_records(user_id, record_date desc);

alter table public.users enable row level security;
alter table public.user_profiles enable row level security;
alter table public.fitness_goals enable row level security;
alter table public.workout_plans enable row level security;
alter table public.workout_days enable row level security;
alter table public.exercises enable row level security;
alter table public.workout_logs enable row level security;
alter table public.nutrition_plans enable row level security;
alter table public.progress_records enable row level security;

-- Idempotent policies make it safe to re-run this schema file.
drop policy if exists "users self access" on public.users;
create policy "users self access" on public.users for all to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "profiles self access" on public.user_profiles;
create policy "profiles self access" on public.user_profiles for all to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "goals self access" on public.fitness_goals;
create policy "goals self access" on public.fitness_goals for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "plans self access" on public.workout_plans;
create policy "plans self access" on public.workout_plans for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "days self access" on public.workout_days;
create policy "days self access" on public.workout_days for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "logs self access" on public.workout_logs;
create policy "logs self access" on public.workout_logs for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "nutrition self access" on public.nutrition_plans;
create policy "nutrition self access" on public.nutrition_plans for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "progress self access" on public.progress_records;
create policy "progress self access" on public.progress_records for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "exercises public read" on public.exercises;
create policy "exercises public read" on public.exercises for select to anon, authenticated using (true);
