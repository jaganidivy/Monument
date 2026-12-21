-- Phase 3 (Expo Go): Saved searches & in-app alerts (T3.1, ADR-007)
-- and demo valuation estimate RPC (T3.2, ADR-008).
-- Builds on 20261221000001–000004.
-- Enforces architecture.md invariants I1, I5, I11, I12, I13, I16.

-- ---------------------------------------------------------------------------
-- 1. T3.1 Saved Searches & Notifications (ADR-007: computed on read, no push)
-- ---------------------------------------------------------------------------
create table public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  label text not null check (pg_catalog.char_length(pg_catalog.btrim(label)) between 2 and 120),
  city text check (city is null or city in ('Mumbai', 'Delhi NCR', 'Bengaluru', 'Goa')),
  property_type text check (property_type is null or property_type in ('Penthouse', 'Villa', 'Apartment', 'Estate', 'Bungalow', 'Heritage Home')),
  min_price_rupees bigint check (min_price_rupees is null or min_price_rupees > 0),
  max_price_rupees bigint check (max_price_rupees is null or max_price_rupees > 0),
  min_bedrooms integer check (min_bedrooms is null or (min_bedrooms between 0 and 30)),
  is_active boolean not null default true,
  last_checked_at timestamptz not null default pg_catalog.now(),
  created_at timestamptz not null default pg_catalog.now(),
  constraint saved_searches_price_range_check check (
    min_price_rupees is null
    or max_price_rupees is null
    or min_price_rupees <= max_price_rupees
  )
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  saved_search_id uuid references public.saved_searches (id) on delete cascade,
  listing_id uuid references public.listings (id) on delete cascade,
  title text not null,
  body text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default pg_catalog.now(),
  unique (user_id, saved_search_id, listing_id)
);

-- ---------------------------------------------------------------------------
-- 2. Indexes on foreign-key, policy, and query columns
-- ---------------------------------------------------------------------------
create index saved_searches_user_id_created_at_idx
  on public.saved_searches (user_id, created_at desc);

create index notifications_user_id_is_read_created_at_idx
  on public.notifications (user_id, is_read, created_at desc);
create index notifications_saved_search_id_idx
  on public.notifications (saved_search_id);
create index notifications_listing_id_idx
  on public.notifications (listing_id);

-- ---------------------------------------------------------------------------
-- 3. Row Level Security & explicit grants (I1)
-- ---------------------------------------------------------------------------
alter table public.saved_searches enable row level security;
alter table public.notifications enable row level security;

revoke all on table public.saved_searches, public.notifications
  from public, anon, authenticated;

-- saved_searches: own rows only; prevent clients from backdating last_checked_at
-- or reassigning user_id.
grant select, delete on table public.saved_searches to authenticated;
grant insert (
  user_id,
  label,
  city,
  property_type,
  min_price_rupees,
  max_price_rupees,
  min_bedrooms,
  is_active
) on table public.saved_searches to authenticated;
grant update (is_active) on table public.saved_searches to authenticated;

create policy "saved_searches_select_own"
  on public.saved_searches
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "saved_searches_insert_own"
  on public.saved_searches
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "saved_searches_update_own"
  on public.saved_searches
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "saved_searches_delete_own"
  on public.saved_searches
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- notifications: own rows only; rows are inserted exclusively by check_saved_search_alerts().
-- Clients may only mark their own notifications read.
grant select on table public.notifications to authenticated;
grant update (is_read) on table public.notifications to authenticated;

create policy "notifications_select_own"
  on public.notifications
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "notifications_update_own"
  on public.notifications
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 4. T3.1 Alert RPCs (I5, I11, I16)
-- ---------------------------------------------------------------------------
-- Computes in-app notifications on read for all active saved searches owned by
-- the caller (ADR-007: no scheduler, no push).
-- Reads exclusively from public.listings_public (I5, I8, I11) and excludes
-- price_hidden = true rows whenever a price bound is set (prevents binary-search leaks).
create or replace function public.check_saved_search_alerts()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_now timestamptz := pg_catalog.now();
  v_search record;
  v_inserted integer := 0;
  v_total_inserted integer := 0;
begin
  if v_uid is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  for v_search in
    select
      ss.id,
      ss.label,
      ss.city,
      ss.property_type,
      ss.min_price_rupees,
      ss.max_price_rupees,
      ss.min_bedrooms,
      ss.last_checked_at
    from public.saved_searches ss
    where ss.user_id = v_uid
      and ss.is_active = true
    order by ss.created_at asc, ss.id asc
    for update
  loop
    insert into public.notifications (
      user_id,
      saved_search_id,
      listing_id,
      title,
      body
    )
    select
      v_uid,
      v_search.id,
      lp.id,
      'New match: ' || lp.title,
      lp.property_type || ' in ' || lp.locality || ', ' || lp.city
    from public.listings_public lp
    where (lp.created_at > v_search.last_checked_at or lp.updated_at > v_search.last_checked_at)
      and (v_search.city is null or lp.city = v_search.city)
      and (v_search.property_type is null or lp.property_type = v_search.property_type)
      and (v_search.min_bedrooms is null or lp.bedrooms >= v_search.min_bedrooms)
      -- Invariant I11: exclude hidden-price listings when any price filter is active.
      and (
        (v_search.min_price_rupees is null and v_search.max_price_rupees is null)
        or (
          not lp.price_hidden
          and lp.price_rupees is not null
          and (v_search.min_price_rupees is null or lp.price_rupees >= v_search.min_price_rupees)
          and (v_search.max_price_rupees is null or lp.price_rupees <= v_search.max_price_rupees)
        )
      )
    on conflict (user_id, saved_search_id, listing_id) do nothing;

    get diagnostics v_inserted = row_count;
    v_total_inserted := v_total_inserted + v_inserted;

    update public.saved_searches ss
    set last_checked_at = v_now
    where ss.id = v_search.id;
  end loop;

  return v_total_inserted;
end;
$$;

revoke execute on function public.check_saved_search_alerts() from public, anon;
grant execute on function public.check_saved_search_alerts() to authenticated;

-- SECURITY INVOKER: RLS on public.notifications restricts updates to caller's own rows.
create or replace function public.mark_all_notifications_read()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  update public.notifications n
  set is_read = true
  where n.user_id = v_uid
    and n.is_read = false;
end;
$$;

revoke execute on function public.mark_all_notifications_read() from public, anon;
grant execute on function public.mark_all_notifications_read() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. T3.2 Demo Valuation Estimate RPC (DELIBERATE I16 EXCEPTION — ADR-008)
-- ---------------------------------------------------------------------------
-- DELIBERATE I16 EXCEPTION (architecture.md §8, §11 I16, ADR-008, ADR-015):
-- Signed-out visitors (`anon`) may browse published listings, so `anon` and
-- `authenticated` may both call get_listing_valuation_estimate(uuid) as the
-- companion aggregate read to public.listings_public.
-- Enforces I5 (published, approved agent, >= 2 photos) and I11 (never reads the
-- target listing's own price_rupees; aggregates ONLY visible-price comparables
-- in the same city and property_type; never returns comparable IDs or prices).
create or replace function public.get_listing_valuation_estimate(
  p_listing_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  -- Suggested constant: minimum visible comparable sample size before emitting an estimate.
  v_min_sample_size constant integer := 3;

  v_city text;
  v_property_type text;
  v_target_area_sqft integer;
  v_sample_count integer := 0;
  v_avg_psf numeric;
  v_avg_psf_rounded bigint;
  v_estimated_rupees bigint;
begin
  if p_listing_id is null then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  -- Deliberately omit price_rupees: I11 requires never inspecting a hidden target price.
  select
    lp.city,
    lp.property_type,
    lp.area_sqft
    into
      v_city,
      v_property_type,
      v_target_area_sqft
    from public.listings_public lp
    where lp.id = p_listing_id;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  select
    count(*)::integer,
    avg(lp.price_rupees::numeric / lp.area_sqft::numeric)
    into
      v_sample_count,
      v_avg_psf
    from public.listings_public lp
    where lp.city = v_city
      and lp.property_type = v_property_type
      and not lp.price_hidden
      and lp.price_rupees is not null
      and lp.area_sqft > 0;

  if v_sample_count < v_min_sample_size or v_avg_psf is null then
    return pg_catalog.jsonb_build_object(
      'listing_id', p_listing_id,
      'city', v_city,
      'property_type', v_property_type,
      'scope', 'city_and_type',
      'sample_count', v_sample_count,
      'min_sample_size', v_min_sample_size,
      'insufficient_sample', true,
      'avg_price_per_sqft', null,
      'estimated_rupees', null,
      'is_demo_estimate', true
    );
  end if;

  v_avg_psf_rounded := pg_catalog.round(v_avg_psf)::bigint;
  v_estimated_rupees := pg_catalog.round(v_avg_psf * v_target_area_sqft::numeric)::bigint;

  return pg_catalog.jsonb_build_object(
    'listing_id', p_listing_id,
    'city', v_city,
    'property_type', v_property_type,
    'scope', 'city_and_type',
    'sample_count', v_sample_count,
    'min_sample_size', v_min_sample_size,
    'insufficient_sample', false,
    'avg_price_per_sqft', v_avg_psf_rounded,
    'estimated_rupees', v_estimated_rupees,
    'is_demo_estimate', true
  );
end;
$$;

revoke execute on function public.get_listing_valuation_estimate(uuid) from public;
grant execute on function public.get_listing_valuation_estimate(uuid) to anon, authenticated;
