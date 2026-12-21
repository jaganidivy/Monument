-- T1.1: Profiles, agencies, agent_profiles, RLS, role guards, helper functions,
-- and submit_agent_application RPC.
-- Enforces architecture.md invariants I1, I4, I13, I16.

-- ---------------------------------------------------------------------------
-- 1. Core tables
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'buyer' check (role in ('buyer', 'agent', 'owner', 'admin')),
  display_name text,
  email text,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (pg_catalog.char_length(pg_catalog.btrim(name)) between 2 and 120),
  city text not null check (city in ('Mumbai', 'Delhi NCR', 'Bengaluru', 'Goa')),
  rera_number text check (rera_number is null or pg_catalog.char_length(pg_catalog.btrim(rera_number)) <= 64),
  created_at timestamptz not null default pg_catalog.now()
);

create table public.agent_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  agency_id uuid not null references public.agencies (id) on delete restrict,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

-- ---------------------------------------------------------------------------
-- 2. Indexes on policy and foreign-key columns
-- ---------------------------------------------------------------------------
create index profiles_role_idx on public.profiles (role);
create index agencies_city_idx on public.agencies (city);
create index agent_profiles_agency_id_idx on public.agent_profiles (agency_id);
create index agent_profiles_status_idx on public.agent_profiles (status);
create index agent_profiles_reviewed_by_idx on public.agent_profiles (reviewed_by);

-- ---------------------------------------------------------------------------
-- 3. Trigger functions (updated_at, signup role lock, self-role guard)
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

revoke execute on function public.set_updated_at() from public, anon, authenticated;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

create trigger agent_profiles_set_updated_at
  before update on public.agent_profiles
  for each row
  execute function public.set_updated_at();

-- Invariant I4: new users are ALWAYS created as 'buyer'.
-- Never read raw_user_meta_data->>'role'.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role, display_name, email)
  values (
    new.id,
    'buyer',
    nullif(pg_catalog.btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), ''),
    new.email
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- Invariant I4: defense-in-depth trigger preventing self-service role changes.
-- Allows changes only when executed by the table owner / superuser (e.g. manual
-- SQL admin bootstrap) or when an admin RPC sets transaction-local
-- monument.allow_role_change = 'on'.
create or replace function public.prevent_self_role_change()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_allow_flag text;
  v_is_owner boolean;
  v_is_superuser boolean;
begin
  if new.role is distinct from old.role then
    v_allow_flag := coalesce(pg_catalog.current_setting('monument.allow_role_change', true), '');
    select pg_catalog.pg_get_userbyid(c.relowner) = current_user
      into v_is_owner
      from pg_catalog.pg_class c
      where c.oid = tg_relid;

    select coalesce(r.rolsuper, false)
      into v_is_superuser
      from pg_catalog.pg_roles r
      where r.rolname = current_user;

    if v_allow_flag <> 'on' and not coalesce(v_is_owner, false) and not coalesce(v_is_superuser, false) then
      raise exception 'forbidden' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

revoke execute on function public.prevent_self_role_change() from public, anon, authenticated;

create trigger profiles_prevent_self_role_change
  before update on public.profiles
  for each row
  execute function public.prevent_self_role_change();

-- ---------------------------------------------------------------------------
-- 4. STABLE SECURITY DEFINER helper functions (I16)
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
  );
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create or replace function public.is_approved_agent()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    join public.agent_profiles ap on ap.user_id = p.id
    where p.id = (select auth.uid())
      and p.role = 'agent'
      and ap.status = 'approved'
  );
$$;

revoke execute on function public.is_approved_agent() from public, anon;
grant execute on function public.is_approved_agent() to authenticated;

-- ADR-006 / flow D: Email verification check is isolated exclusively here.
-- If Gmail SMTP is unavailable and the simulated fallback is enabled, only this
-- function changes.
create or replace function public.is_email_verified()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select u.email_confirmed_at is not null
      from auth.users u
      where u.id = (select auth.uid())
    ),
    false
  );
$$;

revoke execute on function public.is_email_verified() from public, anon;
grant execute on function public.is_email_verified() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Agent application RPC (I4, I16)
-- ---------------------------------------------------------------------------
create or replace function public.submit_agent_application(
  p_agency_name text,
  p_city text,
  p_rera_number text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_role text;
  v_agency_name text := pg_catalog.btrim(coalesce(p_agency_name, ''));
  v_city text := pg_catalog.btrim(coalesce(p_city, ''));
  v_rera_number text := nullif(pg_catalog.btrim(coalesce(p_rera_number, '')), '');
  v_existing public.agent_profiles%rowtype;
  v_agency public.agencies%rowtype;
  v_application public.agent_profiles%rowtype;
begin
  if v_user_id is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  select p.role
    into v_role
    from public.profiles p
    where p.id = v_user_id;

  if v_role is distinct from 'buyer' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if pg_catalog.char_length(v_agency_name) < 2 or pg_catalog.char_length(v_agency_name) > 120 then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  if v_city not in ('Mumbai', 'Delhi NCR', 'Bengaluru', 'Goa') then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  if v_rera_number is not null and pg_catalog.char_length(v_rera_number) > 64 then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  select *
    into v_existing
    from public.agent_profiles ap
    where ap.user_id = v_user_id
    for update;

  if found then
    if v_existing.status in ('pending', 'approved') then
      raise exception 'conflict' using errcode = '23505';
    end if;

    -- Previously rejected: update agency details and reset to pending.
    update public.agencies a
    set
      name = v_agency_name,
      city = v_city,
      rera_number = v_rera_number
    where a.id = v_existing.agency_id
    returning * into v_agency;

    update public.agent_profiles ap
    set
      status = 'pending',
      review_note = null,
      reviewed_by = null,
      reviewed_at = null
    where ap.id = v_existing.id
    returning * into v_application;
  else
    insert into public.agencies (name, city, rera_number)
    values (v_agency_name, v_city, v_rera_number)
    returning * into v_agency;

    insert into public.agent_profiles (user_id, agency_id, status)
    values (v_user_id, v_agency.id, 'pending')
    returning * into v_application;
  end if;

  return pg_catalog.jsonb_build_object(
    'id', v_application.id,
    'user_id', v_application.user_id,
    'agency_id', v_agency.id,
    'agency_name', v_agency.name,
    'city', v_agency.city,
    'rera_number', v_agency.rera_number,
    'status', v_application.status,
    'review_note', v_application.review_note,
    'created_at', v_application.created_at,
    'updated_at', v_application.updated_at
  );
end;
$$;

revoke execute on function public.submit_agent_application(text, text, text) from public, anon;
grant execute on function public.submit_agent_application(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Row Level Security and explicit grants (I1, I4)
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.agencies enable row level security;
alter table public.agent_profiles enable row level security;

revoke all on table public.profiles, public.agencies, public.agent_profiles from public, anon;
revoke all on table public.profiles, public.agencies, public.agent_profiles from authenticated;

grant select on table public.profiles, public.agencies, public.agent_profiles to authenticated;
grant update (display_name) on table public.profiles to authenticated;
revoke update (role) on table public.profiles from authenticated;

-- profiles: read own or admin; update own display_name only (no client insert/delete)
create policy "profiles_select_own_or_admin"
  on public.profiles
  for select
  to authenticated
  using (
    (select auth.uid()) = id
    or (select public.is_admin())
  );

create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- agencies: read linked agency or admin (buyers/anon read agency name via listings_public in T1.2)
create policy "agencies_select_own_or_admin"
  on public.agencies
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.agent_profiles ap
      where ap.agency_id = agencies.id
        and ap.user_id = (select auth.uid())
    )
    or (select public.is_admin())
  );

-- agent_profiles: read own or admin (all writes go through RPCs)
create policy "agent_profiles_select_own_or_admin"
  on public.agent_profiles
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or (select public.is_admin())
  );
