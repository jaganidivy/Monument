-- Phase 2: Saved homes (T2.1), listing counters & agent stats (T2.2),
-- and simulated lead wallet RPCs (T2.3).
-- Builds on 20261221000001–000003.
-- Enforces architecture.md invariants I1, I5, I10, I11, I13, I16.

-- ---------------------------------------------------------------------------
-- 1. T2.1 Saved Homes (public.saved_listings)
-- ---------------------------------------------------------------------------
create table public.saved_listings (
  user_id uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default pg_catalog.now(),
  primary key (user_id, listing_id)
);

create index saved_listings_listing_id_idx
  on public.saved_listings (listing_id);

-- ---------------------------------------------------------------------------
-- 2. T2.2 Listing Counters (free-tier 500 MB rule: counters, not event rows)
-- ---------------------------------------------------------------------------
create table public.listing_counters (
  listing_id uuid primary key references public.listings (id) on delete cascade,
  views_count integer not null default 0 check (views_count >= 0),
  saves_count integer not null default 0 check (saves_count >= 0),
  updated_at timestamptz not null default pg_catalog.now()
);

-- ---------------------------------------------------------------------------
-- 3. Row Level Security & explicit grants (I1)
-- ---------------------------------------------------------------------------
alter table public.saved_listings enable row level security;
alter table public.listing_counters enable row level security;

revoke all on table public.saved_listings from public, anon, authenticated;
grant select, insert, delete on table public.saved_listings to authenticated;

-- Buyer own rows only (architecture.md §8 RLS contract).
create policy "saved_listings_select_own"
  on public.saved_listings
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "saved_listings_insert_own_buyer"
  on public.saved_listings
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'buyer'
    )
    and exists (
      select 1
      from public.listings_public lp
      where lp.id = saved_listings.listing_id
    )
  );

create policy "saved_listings_delete_own"
  on public.saved_listings
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- listing_counters: owning agent or admin SELECT only; no direct client writes.
revoke all on table public.listing_counters from public, anon, authenticated;
grant select on table public.listing_counters to authenticated;

create policy "listing_counters_select_own_or_admin"
  on public.listing_counters
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.listings l
      where l.id = listing_counters.listing_id
        and l.agent_id = (select auth.uid())
    )
    or (select public.is_admin())
  );

-- ---------------------------------------------------------------------------
-- 4. Saves counter trigger (atomic, never negative)
-- ---------------------------------------------------------------------------
create or replace function public.sync_listing_saves_counter()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.listing_counters (listing_id, views_count, saves_count, updated_at)
    values (new.listing_id, 0, 1, pg_catalog.now())
    on conflict (listing_id) do update
      set
        saves_count = public.listing_counters.saves_count + 1,
        updated_at = pg_catalog.now();
    return new;
  end if;

  -- TG_OP = 'DELETE': skip counter upsert if the parent listing is cascading away.
  if exists (
    select 1
    from public.listings l
    where l.id = old.listing_id
  ) then
    insert into public.listing_counters (listing_id, views_count, saves_count, updated_at)
    values (old.listing_id, 0, 0, pg_catalog.now())
    on conflict (listing_id) do update
      set
        saves_count = greatest(0, public.listing_counters.saves_count - 1),
        updated_at = pg_catalog.now();
  end if;

  return old;
end;
$$;

revoke execute on function public.sync_listing_saves_counter() from public, anon, authenticated;

create trigger saved_listings_sync_counter
  after insert or delete on public.saved_listings
  for each row
  execute function public.sync_listing_saves_counter();

-- ---------------------------------------------------------------------------
-- 5. Listing view counter RPC (DELIBERATE I16 EXCEPTION: signed-out browse)
-- ---------------------------------------------------------------------------
-- DELIBERATE I16 EXCEPTION (architecture.md §8, §11 I16):
-- Signed-out visitors (`anon`) may browse published listings, so `anon` and
-- `authenticated` may both call record_listing_view(uuid). It only increments
-- the counter for published listings owned by approved agents with >= 2 photos
-- (I5); any other ID is a silent no-op and exposes no data.
create or replace function public.record_listing_view(
  p_listing_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_listing_id is null then
    return;
  end if;

  if not exists (
    select 1
    from public.listings l
    join public.profiles p on p.id = l.agent_id
    join public.agent_profiles ap on ap.user_id = l.agent_id
    where l.id = p_listing_id
      and l.status = 'published'
      and p.role = 'agent'
      and ap.status = 'approved'
      and (
        select count(*)
        from public.listing_photos lp
        where lp.listing_id = l.id
      ) >= 2
  ) then
    return;
  end if;

  insert into public.listing_counters (listing_id, views_count, saves_count, updated_at)
  values (p_listing_id, 1, 0, pg_catalog.now())
  on conflict (listing_id) do update
    set
      views_count = public.listing_counters.views_count + 1,
      updated_at = pg_catalog.now();
end;
$$;

revoke execute on function public.record_listing_view(uuid) from public;
grant execute on function public.record_listing_view(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. Agent listing stats RPC (I16)
-- ---------------------------------------------------------------------------
create or replace function public.get_agent_listing_stats()
returns table (
  listing_id uuid,
  title text,
  city text,
  locality text,
  status text,
  views_count integer,
  saves_count integer,
  leads_count bigint,
  billable_leads_count bigint,
  unpaid_leads_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  if not (select public.is_approved_agent()) and not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  select
    l.id as listing_id,
    l.title,
    l.city,
    l.locality,
    l.status,
    coalesce(lc.views_count, 0) as views_count,
    coalesce(lc.saves_count, 0) as saves_count,
    coalesce(ls.leads_count, 0)::bigint as leads_count,
    coalesce(ls.billable_leads_count, 0)::bigint as billable_leads_count,
    coalesce(ls.unpaid_leads_count, 0)::bigint as unpaid_leads_count
  from public.listings l
  left join public.listing_counters lc on lc.listing_id = l.id
  left join lateral (
    select
      count(*)::bigint as leads_count,
      count(*) filter (where ld.is_billable)::bigint as billable_leads_count,
      count(*) filter (where ld.billing_status = 'unpaid')::bigint as unpaid_leads_count
    from public.leads ld
    where ld.listing_id = l.id
      and ld.agent_id = v_uid
  ) ls on true
  where l.agent_id = v_uid
  order by l.updated_at desc, l.id asc;
end;
$$;

revoke execute on function public.get_agent_listing_stats() from public, anon;
grant execute on function public.get_agent_listing_stats() to authenticated;

-- ---------------------------------------------------------------------------
-- 7. T2.3 Simulated Lead Wallet RPCs (append-only I10, I16)
-- ---------------------------------------------------------------------------
create or replace function public.request_demo_wallet_top_up(
  p_amount integer default 50
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_new_balance bigint := 0;
begin
  if v_uid is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  if not (select public.is_approved_agent()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_amount is null or p_amount not in (25, 50, 100) then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  -- Serialize wallet writes per agent to match submit_inquiry / submit_owner_request.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(v_uid::text));

  insert into public.wallet_entries (
    agent_id,
    lead_id,
    entry_type,
    amount,
    note,
    created_by
  ) values (
    v_uid,
    null,
    'top_up',
    p_amount,
    'Demo top-up (simulated credits)',
    v_uid
  );

  select coalesce(sum(we.amount), 0)::bigint
    into v_new_balance
    from public.wallet_entries we
    where we.agent_id = v_uid;

  return pg_catalog.jsonb_build_object(
    'new_balance', v_new_balance,
    'amount_added', p_amount
  );
end;
$$;

revoke execute on function public.request_demo_wallet_top_up(integer) from public, anon;
grant execute on function public.request_demo_wallet_top_up(integer) to authenticated;

create or replace function public.get_my_wallet_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  -- Suggested / configurable demo constant (Stitch 26b)
  v_lead_cost constant integer := 5;
  v_balance bigint := 0;
  v_total_added bigint := 0;
  v_total_charged bigint := 0;
begin
  if v_uid is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  if not (select public.is_approved_agent()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select
    coalesce(sum(we.amount), 0)::bigint,
    coalesce(sum(case when we.amount > 0 then we.amount else 0 end), 0)::bigint,
    coalesce(sum(case when we.entry_type = 'lead_charge' then -we.amount else 0 end), 0)::bigint
    into
      v_balance,
      v_total_added,
      v_total_charged
    from public.wallet_entries we
    where we.agent_id = v_uid;

  return pg_catalog.jsonb_build_object(
    'balance', v_balance,
    'lead_cost', v_lead_cost,
    'total_credits_added', v_total_added,
    'total_credits_charged', v_total_charged
  );
end;
$$;

revoke execute on function public.get_my_wallet_summary() from public, anon;
grant execute on function public.get_my_wallet_summary() to authenticated;
