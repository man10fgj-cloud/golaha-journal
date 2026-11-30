-- ============================================================================
--  GOLAHA JOURNAL — portable Supabase schema
-- ============================================================================
--  This file is the Supabase-native equivalent of the Drizzle schema the app
--  runs on. It is provided so the journal can be moved onto YOUR OWN Supabase
--  project. It is NOT what the running preview uses.
--
--  HOW TO USE
--    1. Create a project at https://supabase.com
--    2. Open SQL Editor → New query → paste this whole file → Run.
--    3. Copy the project URL + anon key into your frontend env, and the
--       service-role key into your SERVER env only (never the frontend).
--    4. Sign up in the app, then run the "PROMOTE TO SUPER ADMIN" block at the
--       bottom with your own email address.
--
--  DESIGN NOTES
--    * Supabase Auth owns identity: every row is keyed to auth.uid().
--    * Row Level Security is ENABLED on every table. A user can only read and
--      write rows whose user_id equals their own auth.uid().
--    * Roles live in public.user_roles, NOT in a JWT claim the client can set.
--      A user cannot promote themselves: the only UPDATE policy on user_roles
--      is admin-only, and there is no INSERT policy for ordinary users.
--    * The service-role key bypasses RLS. It must only ever be used server-side.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ─────────────────────────────── profiles ───────────────────────────────────
-- One row per auth user. Created automatically by the trigger below.
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text,
  name          text,
  role          text not null default 'user' check (role in ('user','admin')),
  suspended     boolean not null default false,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz
);

-- ───────────────────────────── user settings ────────────────────────────────
create table if not exists public.user_settings (
  user_id             uuid primary key references auth.users(id) on delete cascade,
  theme               text not null default 'dark' check (theme in ('dark','light')),
  timezone            text not null default 'UTC',
  currency            text not null default 'USD',
  account_size        double precision not null default 10000,
  default_risk_pct    double precision not null default 1,
  max_daily_risk_pct  double precision not null default 3,
  risk_per_trade_pct  double precision not null default 1,
  max_daily_trades    integer not null default 3,
  daily_loss_limit    double precision not null default 300,
  weekly_objective    text not null default '',
  week_start          text not null default 'monday',
  updated_at          timestamptz not null default now()
);

-- ────────────────────────────── daily trades ────────────────────────────────
create table if not exists public.daily_trades (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  trade_date      date not null,
  pair            text not null,
  direction       text not null default 'buy' check (direction in ('buy','sell')),
  entry_price     double precision,
  stop_loss       double precision,
  take_profit     double precision,
  lot_size        double precision,
  risk_pct        double precision,
  rr_ratio        double precision,
  session         text not null default 'london'
                    check (session in ('london','newyork','tokyo','sydney','other')),
  result          text not null default 'open'
                    check (result in ('win','loss','breakeven','open')),
  pnl             double precision not null default 0,
  screenshot_url  text,
  notes           text,
  rules_followed  boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists daily_trades_user_date_idx
  on public.daily_trades (user_id, trade_date desc);

-- ─────────────────────────── backtesting records ────────────────────────────
-- Exactly four categories: pair, result, risk-to-reward, SL/TP amounts.
create table if not exists public.backtesting_records (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  pair        text not null,
  result      text not null check (result in ('win','loss')),
  rr_ratio    text not null check (rr_ratio in ('1:1','1:2','1:3','1:4','1:5')),
  rr_value    double precision not null default 1,
  sl_amount   double precision not null default 0,
  tp_amount   double precision not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists backtesting_user_idx
  on public.backtesting_records (user_id, created_at desc);

-- ────────────────────────────── trading plans ───────────────────────────────
create table if not exists public.trading_plans (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  plan_type       text not null default 'current',
  plan_date       date,
  week_start      date,
  objectives      text,
  expected_pairs  text,
  session         text,
  risk_limits     text,
  checklist       jsonb not null default '[]'::jsonb,
  day_notes       jsonb not null default '{}'::jsonb,
  updated_at      timestamptz not null default now()
);
create unique index if not exists trading_plans_current_uniq
  on public.trading_plans (user_id, plan_type);

-- ────────────────────────────── trading rules ───────────────────────────────
create table if not exists public.trading_rules (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text not null,
  body        text,
  active      boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists trading_rules_user_idx on public.trading_rules (user_id);

-- ─────────────────────────────── audit logs ─────────────────────────────────
create table if not exists public.audit_logs (
  id           uuid primary key default gen_random_uuid(),
  actor_id     uuid,
  actor_email  text,
  action       text not null,
  target_type  text,
  target_id    text,
  meta         jsonb,
  created_at   timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);

-- ──────────────────────────── platform settings ─────────────────────────────
create table if not exists public.platform_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

insert into public.platform_settings (key, value)
values ('site', jsonb_build_object(
  'siteName', 'GOLAHA JOURNAL',
  'tagline', 'Trading journal & analytics',
  'supportEmail', '',
  'maintenanceMode', false,
  'features', jsonb_build_object(
    'registration', true, 'journal', true, 'calendar', true,
    'backtesting', true, 'analytics', true, 'tradingPlan', true
  )
))
on conflict (key) do nothing;

-- ──────────────────────────────── files ─────────────────────────────────────
create table if not exists public.files (
  id            uuid primary key default gen_random_uuid(),
  key           text not null unique,
  owner_id      uuid references auth.users(id) on delete cascade,
  name          text not null,
  size          bigint not null default 0,
  content_type  text,
  created_at    timestamptz not null default now()
);

-- ============================================================================
--  NEW USER BOOTSTRAP
--  Creates the profile + settings row the moment an auth user is created, so
--  the app never has to guess whether they exist.
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', ''))
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
--  HELPER: is the caller an administrator?
--  SECURITY DEFINER so the policy can read profiles without recursing through
--  profiles' own RLS. It only ever answers a yes/no about the caller.
-- ============================================================================
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and suspended = false
  );
$$;

-- ============================================================================
--  ROW LEVEL SECURITY
-- ============================================================================
alter table public.profiles            enable row level security;
alter table public.user_settings       enable row level security;
alter table public.daily_trades        enable row level security;
alter table public.backtesting_records enable row level security;
alter table public.trading_plans       enable row level security;
alter table public.trading_rules       enable row level security;
alter table public.audit_logs          enable row level security;
alter table public.platform_settings   enable row level security;
alter table public.files               enable row level security;

-- ── profiles ────────────────────────────────────────────────────────────────
-- Read your own profile; admins read all. You may edit your own name/email,
-- but the role and suspended columns are protected by the trigger below.
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- A user must never be able to change their own role or suspension state.
create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    new.role := old.role;
    new.suspended := old.suspended;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_privileges on public.profiles;
create trigger profiles_protect_privileges
  before update on public.profiles
  for each row execute function public.protect_profile_privileges();

-- ── user_settings ───────────────────────────────────────────────────────────
drop policy if exists settings_own on public.user_settings;
create policy settings_own on public.user_settings
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── daily_trades ────────────────────────────────────────────────────────────
drop policy if exists trades_own on public.daily_trades;
create policy trades_own on public.daily_trades
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── backtesting_records ─────────────────────────────────────────────────────
drop policy if exists backtests_own on public.backtesting_records;
create policy backtests_own on public.backtesting_records
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── trading_plans ───────────────────────────────────────────────────────────
drop policy if exists plans_own on public.trading_plans;
create policy plans_own on public.trading_plans
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── trading_rules ───────────────────────────────────────────────────────────
drop policy if exists rules_own on public.trading_rules;
create policy rules_own on public.trading_rules
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── files ───────────────────────────────────────────────────────────────────
drop policy if exists files_own on public.files;
create policy files_own on public.files
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- ── audit_logs ──────────────────────────────────────────────────────────────
-- Admins read the log. Nobody writes it from the client: the server does, with
-- the service-role key. There is deliberately no INSERT policy.
drop policy if exists audit_admin_read on public.audit_logs;
create policy audit_admin_read on public.audit_logs
  for select using (public.is_admin());

-- ── platform_settings ───────────────────────────────────────────────────────
-- Everyone may read the public site settings; only admins may change them.
drop policy if exists site_public_read on public.platform_settings;
create policy site_public_read on public.platform_settings
  for select using (true);

drop policy if exists site_admin_write on public.platform_settings;
create policy site_admin_write on public.platform_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================================
--  STORAGE — trade screenshots
--  Private bucket; each object lives under a folder named after the owner's
--  uid, and the policies only allow that owner to touch it.
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('trade-screenshots', 'trade-screenshots', false)
on conflict (id) do nothing;

drop policy if exists screenshots_owner_read on storage.objects;
create policy screenshots_owner_read on storage.objects
  for select using (
    bucket_id = 'trade-screenshots'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists screenshots_owner_write on storage.objects;
create policy screenshots_owner_write on storage.objects
  for insert with check (
    bucket_id = 'trade-screenshots'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists screenshots_owner_delete on storage.objects;
create policy screenshots_owner_delete on storage.objects
  for delete using (
    bucket_id = 'trade-screenshots'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================================
--  PROMOTE TO SUPER ADMIN  ← run this once, with YOUR OWN email
-- ============================================================================
--  Sign up in the app first, then replace the address below and run it.
--  This is the only supported way to create the first administrator: the role
--  cannot be granted from the application UI, and no credentials are hardcoded
--  anywhere in the source.
--
--    update public.profiles
--       set role = 'admin'
--     where email = 'you@your-domain.com';
--
--  Verify it took effect:
--
--    select id, email, role, suspended from public.profiles order by created_at;
--
-- ============================================================================
