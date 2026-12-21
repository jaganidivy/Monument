-- T1.4: Inquiries, owner_requests, leads, append-only wallet_entries ledger,
-- RLS policies (I1), billing/routing/status RPCs (I7, I8, I9, I10, I12, I16),
-- approve_agent initial demo top-up, and get_admin_overview_totals real lead count.
-- Builds on 20261221000001_profiles_agents.sql and 20261221000002_listings_photos.sql.
--
-- Configurable demo constants (Suggested, from Stitch 26b):
--   - Lead cost: 5 simulated credits
--   - Initial demo top-up on approve_agent: +50 simulated credits (once per agent)
--   - Duplicate-lead window: interval '7 days' (ADR-018, Decided)

-- ---------------------------------------------------------------------------
-- 1. Core tables
-- ---------------------------------------------------------------------------
create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete restrict,
  buyer_id uuid not null references public.profiles (id) on delete restrict,
  message text not null check (pg_catalog.char_length(pg_catalog.btrim(message)) between 10 and 2000),
  buyer_email_verified boolean not null,
  is_duplicate boolean not null default false,
  created_at timestamptz not null default pg_catalog.now()
);

create table public.owner_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  city text not null check (city in ('Mumbai', 'Delhi NCR', 'Bengaluru', 'Goa')),
  locality text not null check (pg_catalog.char_length(pg_catalog.btrim(locality)) between 2 and 120),
  property_type text not null check (property_type in ('Penthouse', 'Villa', 'Apartment', 'Estate', 'Bungalow', 'Heritage Home')),
  estimated_price_rupees bigint check (estimated_price_rupees is null or estimated_price_rupees > 0),
  area_sqft integer not null check (area_sqft > 0),
  bedrooms integer not null check (bedrooms between 0 and 30),
  bathrooms integer not null check (bathrooms between 0 and 40),
  description text not null check (pg_catalog.char_length(pg_catalog.btrim(description)) between 10 and 3000),
  owner_email_verified boolean not null,
  matched_agents_count integer not null default 0 check (matched_agents_count >= 0),
  created_at timestamptz not null default pg_catalog.now()
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('inquiry', 'vendor')),
  inquiry_id uuid references public.inquiries (id) on delete cascade,
  owner_request_id uuid references public.owner_requests (id) on delete cascade,
  agent_id uuid not null references public.profiles (id) on delete restrict,
  listing_id uuid references public.listings (id) on delete set null,
  sender_id uuid not null references public.profiles (id) on delete restrict,
  sender_display_name text,
  city text,
  locality text,
  listing_title text,
  message text not null,
  is_email_verified boolean not null,
  is_duplicate boolean not null default false,
  is_billable boolean not null,
  billing_status text not null check (billing_status in ('charged', 'unpaid', 'unverified', 'duplicate')),
  credits_charged integer not null default 0 check (credits_charged >= 0),
  status text not null default 'new' check (status in ('new', 'contacted', 'archived')),
  created_at timestamptz not null default pg_catalog.now(),
  constraint leads_single_source_check check (
    (kind = 'inquiry' and inquiry_id is not null and owner_request_id is null)
    or (kind = 'vendor' and owner_request_id is not null and inquiry_id is null)
  ),
  constraint leads_billing_consistency_check check (
    (billing_status = 'charged' and is_billable = true and credits_charged > 0)
    or (billing_status = 'unpaid' and is_billable = true and credits_charged = 0)
    or (billing_status in ('unverified', 'duplicate') and is_billable = false and credits_charged = 0)
  )
);

-- Invariant I10: Append-only simulated credit ledger.
create table public.wallet_entries (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.profiles (id) on delete restrict,
  lead_id uuid references public.leads (id) on delete restrict,
  entry_type text not null check (entry_type in ('top_up', 'lead_charge', 'adjustment')),
  amount integer not null check (amount <> 0),
  note text not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default pg_catalog.now()
);

-- ---------------------------------------------------------------------------
-- 2. Indexes on foreign-key, policy, and filter columns
-- ---------------------------------------------------------------------------
create index inquiries_buyer_id_created_at_idx
  on public.inquiries (buyer_id, created_at desc);
create index inquiries_listing_id_buyer_id_created_at_idx
  on public.inquiries (listing_id, buyer_id, created_at desc);

create index owner_requests_owner_id_created_at_idx
  on public.owner_requests (owner_id, created_at desc);
create index owner_requests_city_idx
  on public.owner_requests (city);

create index leads_agent_id_created_at_idx
  on public.leads (agent_id, created_at desc);
create index leads_owner_request_id_idx
  on public.leads (owner_request_id);
create index leads_inquiry_id_idx
  on public.leads (inquiry_id);
create index leads_listing_id_idx
  on public.leads (listing_id);
create index leads_sender_id_agent_id_kind_created_at_idx
  on public.leads (sender_id, agent_id, kind, created_at desc);

create index wallet_entries_agent_id_created_at_idx
  on public.wallet_entries (agent_id, created_at desc);
create index wallet_entries_lead_id_idx
  on public.wallet_entries (lead_id);
create index wallet_entries_created_by_idx
  on public.wallet_entries (created_by);

-- ---------------------------------------------------------------------------
-- 3. Append-only ledger guard trigger (I10)
-- ---------------------------------------------------------------------------
create or replace function public.prevent_wallet_entry_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'wallet_append_only' using errcode = '42501';
end;
$$;

revoke execute on function public.prevent_wallet_entry_mutation() from public, anon, authenticated;

create trigger wallet_entries_prevent_mutation
  before update or delete on public.wallet_entries
  for each row
  execute function public.prevent_wallet_entry_mutation();

-- ---------------------------------------------------------------------------
-- 4. Row Level Security and explicit grants (I1, I10)
-- ---------------------------------------------------------------------------
alter table public.inquiries enable row level security;
alter table public.owner_requests enable row level security;
alter table public.leads enable row level security;
alter table public.wallet_entries enable row level security;

revoke all on table public.inquiries, public.owner_requests, public.leads, public.wallet_entries
  from public, anon, authenticated;

-- Read-only table grants to authenticated; all mutations go through RPCs.
grant select on table public.inquiries, public.owner_requests, public.leads, public.wallet_entries
  to authenticated;

create policy "inquiries_select_own_or_admin"
  on public.inquiries
  for select
  to authenticated
  using (
    buyer_id = (select auth.uid())
    or (select public.is_admin())
  );

create policy "owner_requests_select_own_or_admin"
  on public.owner_requests
  for select
  to authenticated
  using (
    owner_id = (select auth.uid())
    or (select public.is_admin())
  );

create policy "leads_select_own_or_admin"
  on public.leads
  for select
  to authenticated
  using (
    agent_id = (select auth.uid())
    or (select public.is_admin())
  );

create policy "wallet_entries_select_own_or_admin"
  on public.wallet_entries
  for select
  to authenticated
  using (
    agent_id = (select auth.uid())
    or (select public.is_admin())
  );

-- ---------------------------------------------------------------------------
-- 5. Updated admin RPCs (initial demo top-up + real total_leads count)
-- ---------------------------------------------------------------------------
create or replace function public.approve_agent(
  p_agent_profile_id uuid,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_note text := nullif(pg_catalog.btrim(coalesce(p_note, '')), '');
  v_user_id uuid;
  -- Suggested / configurable demo constant (Stitch 26b)
  v_initial_top_up constant integer := 50;
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select ap.user_id
    into v_user_id
    from public.agent_profiles ap
    where ap.id = p_agent_profile_id
    for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  update public.agent_profiles ap
  set
    status = 'approved',
    review_note = v_note,
    reviewed_by = v_admin_id,
    reviewed_at = pg_catalog.now()
  where ap.id = p_agent_profile_id;

  perform pg_catalog.set_config('monument.allow_role_change', 'on', true);

  update public.profiles p
  set role = 'agent'
  where p.id = v_user_id;

  -- Serialize wallet initialization so repeated approvals never double-credit.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(v_user_id::text));

  if not exists (
    select 1
    from public.wallet_entries we
    where we.agent_id = v_user_id
  ) then
    insert into public.wallet_entries (
      agent_id,
      lead_id,
      entry_type,
      amount,
      note,
      created_by
    ) values (
      v_user_id,
      null,
      'top_up',
      v_initial_top_up,
      'Initial demo credit top-up on agent approval',
      v_admin_id
    );
  end if;
end;
$$;

revoke execute on function public.approve_agent(uuid, text) from public, anon;
grant execute on function public.approve_agent(uuid, text) to authenticated;

create or replace function public.get_admin_overview_totals()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return pg_catalog.jsonb_build_object(
    'pending_agents', (select count(*)::integer from public.agent_profiles ap where ap.status = 'pending'),
    'pending_listings', (select count(*)::integer from public.listings l where l.status = 'pending_review'),
    'published_listings', (select count(*)::integer from public.listings l where l.status = 'published'),
    'approved_agents', (select count(*)::integer from public.agent_profiles ap where ap.status = 'approved'),
    'total_leads', (select count(*)::integer from public.leads)
  );
end;
$$;

revoke execute on function public.get_admin_overview_totals() from public, anon;
grant execute on function public.get_admin_overview_totals() to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Inquiry, Owner Request, Lead Status, and Buyer Inquiry Read RPCs (I16)
-- ---------------------------------------------------------------------------
create or replace function public.submit_inquiry(
  p_listing_id uuid,
  p_message text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_message text := pg_catalog.btrim(coalesce(p_message, ''));
  -- Suggested / configurable demo constant (Stitch 26b)
  v_lead_cost constant integer := 5;
  -- Decided (ADR-018)
  v_dup_window constant interval := interval '7 days';

  v_agent_id uuid;
  v_city text;
  v_locality text;
  v_title text;
  v_photo_count integer := 0;
  v_sender_display_name text;
  v_verified boolean;
  v_duplicate boolean;
  v_is_billable boolean;
  v_billing_status text;
  v_credits_charged integer := 0;
  v_balance bigint := 0;
  v_inquiry_id uuid;
  v_lead_id uuid;
begin
  if v_uid is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  if p_listing_id is null then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  if pg_catalog.char_length(v_message) < 10 or pg_catalog.char_length(v_message) > 2000 then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  -- Invariant I5: listing must be published, agent must be approved, photo count >= 2.
  select
    l.agent_id,
    l.city,
    l.locality,
    l.title,
    (
      select count(*)::integer
      from public.listing_photos lp
      where lp.listing_id = l.id
    )
    into
      v_agent_id,
      v_city,
      v_locality,
      v_title,
      v_photo_count
    from public.listings l
    join public.profiles p on p.id = l.agent_id
    join public.agent_profiles ap on ap.user_id = l.agent_id
    where l.id = p_listing_id
      and l.status = 'published'
      and p.role = 'agent'
      and ap.status = 'approved';

  if not found or v_photo_count < 2 then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  select p.display_name
    into v_sender_display_name
    from public.profiles p
    where p.id = v_uid;

  -- Lock agent wallet before duplicate/balance checks to prevent races.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(v_agent_id::text));

  v_verified := public.is_email_verified();

  select exists (
    select 1
    from public.inquiries i
    where i.buyer_id = v_uid
      and i.listing_id = p_listing_id
      and i.created_at >= pg_catalog.now() - v_dup_window
  )
    into v_duplicate;

  insert into public.inquiries (
    listing_id,
    buyer_id,
    message,
    buyer_email_verified,
    is_duplicate
  ) values (
    p_listing_id,
    v_uid,
    v_message,
    v_verified,
    v_duplicate
  )
  returning id into v_inquiry_id;

  -- Invariant I9: billing status is always computed server-side.
  v_is_billable := v_verified and not v_duplicate;

  if not v_verified then
    v_billing_status := 'unverified';
    v_credits_charged := 0;
  elsif v_duplicate then
    v_billing_status := 'duplicate';
    v_credits_charged := 0;
  else
    select coalesce(sum(we.amount), 0)::bigint
      into v_balance
      from public.wallet_entries we
      where we.agent_id = v_agent_id;

    if v_balance >= v_lead_cost then
      v_billing_status := 'charged';
      v_credits_charged := v_lead_cost;
    else
      -- Delivery is never blocked and wallet balance never goes negative (ADR-005).
      v_billing_status := 'unpaid';
      v_credits_charged := 0;
    end if;
  end if;

  insert into public.leads (
    kind,
    inquiry_id,
    owner_request_id,
    agent_id,
    listing_id,
    sender_id,
    sender_display_name,
    city,
    locality,
    listing_title,
    message,
    is_email_verified,
    is_duplicate,
    is_billable,
    billing_status,
    credits_charged,
    status
  ) values (
    'inquiry',
    v_inquiry_id,
    null,
    v_agent_id,
    p_listing_id,
    v_uid,
    v_sender_display_name,
    v_city,
    v_locality,
    v_title,
    v_message,
    v_verified,
    v_duplicate,
    v_is_billable,
    v_billing_status,
    v_credits_charged,
    'new'
  )
  returning id into v_lead_id;

  if v_billing_status = 'charged' then
    insert into public.wallet_entries (
      agent_id,
      lead_id,
      entry_type,
      amount,
      note,
      created_by
    ) values (
      v_agent_id,
      v_lead_id,
      'lead_charge',
      -v_lead_cost,
      'Lead charge: buyer inquiry',
      null
    );
  end if;

  -- Invariant I8: never expose agent email, phone, or wallet balance to buyer.
  return pg_catalog.jsonb_build_object(
    'inquiry_id', v_inquiry_id,
    'is_duplicate', v_duplicate,
    'is_email_verified', v_verified
  );
end;
$$;

revoke execute on function public.submit_inquiry(uuid, text) from public, anon;
grant execute on function public.submit_inquiry(uuid, text) to authenticated;

create or replace function public.submit_owner_request(
  p_city text,
  p_locality text,
  p_property_type text,
  p_area_sqft integer,
  p_bedrooms integer,
  p_bathrooms integer,
  p_description text,
  p_estimated_price_rupees bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text;
  v_sender_display_name text;
  v_city text := pg_catalog.btrim(coalesce(p_city, ''));
  v_locality text := pg_catalog.btrim(coalesce(p_locality, ''));
  v_property_type text := pg_catalog.btrim(coalesce(p_property_type, ''));
  v_description text := pg_catalog.btrim(coalesce(p_description, ''));
  -- Suggested / configurable demo constant (Stitch 26b)
  v_lead_cost constant integer := 5;
  -- Decided (ADR-018)
  v_dup_window constant interval := interval '7 days';

  v_verified boolean;
  v_request_id uuid;
  v_agent_id uuid;
  v_duplicate boolean;
  v_is_billable boolean;
  v_billing_status text;
  v_credits_charged integer := 0;
  v_balance bigint := 0;
  v_lead_id uuid;
  v_matched_count integer := 0;
begin
  if v_uid is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  select p.role, p.display_name
    into v_role, v_sender_display_name
    from public.profiles p
    where p.id = v_uid;

  -- Invariant I7: owners route exclusively through owner_requests -> Vendor Leads.
  if v_role is distinct from 'owner' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if v_city not in ('Mumbai', 'Delhi NCR', 'Bengaluru', 'Goa') then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  if pg_catalog.char_length(v_locality) < 2 or pg_catalog.char_length(v_locality) > 120 then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  if v_property_type not in ('Penthouse', 'Villa', 'Apartment', 'Estate', 'Bungalow', 'Heritage Home') then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  if p_estimated_price_rupees is not null and p_estimated_price_rupees <= 0 then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  if p_area_sqft is null or p_area_sqft <= 0 then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  if p_bedrooms is null or p_bedrooms < 0 or p_bedrooms > 30 then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  if p_bathrooms is null or p_bathrooms < 0 or p_bathrooms > 40 then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  if pg_catalog.char_length(v_description) < 10 or pg_catalog.char_length(v_description) > 3000 then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  v_verified := public.is_email_verified();

  insert into public.owner_requests (
    owner_id,
    city,
    locality,
    property_type,
    estimated_price_rupees,
    area_sqft,
    bedrooms,
    bathrooms,
    description,
    owner_email_verified,
    matched_agents_count
  ) values (
    v_uid,
    v_city,
    v_locality,
    v_property_type,
    p_estimated_price_rupees,
    p_area_sqft,
    p_bedrooms,
    p_bathrooms,
    v_description,
    v_verified,
    0
  )
  returning id into v_request_id;

  -- ADR-016: Vendor Lead goes to every approved agent whose agency city matches.
  -- Ordered by user_id to keep advisory lock acquisition order deadlock-free.
  for v_agent_id in
    select ap.user_id
    from public.agent_profiles ap
    join public.agencies a on a.id = ap.agency_id
    join public.profiles p on p.id = ap.user_id
    where ap.status = 'approved'
      and p.role = 'agent'
      and a.city = v_city
    order by ap.user_id asc
  loop
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(v_agent_id::text));

    select exists (
      select 1
      from public.leads l
      where l.sender_id = v_uid
        and l.agent_id = v_agent_id
        and l.kind = 'vendor'
        and l.created_at >= pg_catalog.now() - v_dup_window
    )
      into v_duplicate;

    v_is_billable := v_verified and not v_duplicate;

    if not v_verified then
      v_billing_status := 'unverified';
      v_credits_charged := 0;
    elsif v_duplicate then
      v_billing_status := 'duplicate';
      v_credits_charged := 0;
    else
      select coalesce(sum(we.amount), 0)::bigint
        into v_balance
        from public.wallet_entries we
        where we.agent_id = v_agent_id;

      if v_balance >= v_lead_cost then
        v_billing_status := 'charged';
        v_credits_charged := v_lead_cost;
      else
        v_billing_status := 'unpaid';
        v_credits_charged := 0;
      end if;
    end if;

    insert into public.leads (
      kind,
      inquiry_id,
      owner_request_id,
      agent_id,
      listing_id,
      sender_id,
      sender_display_name,
      city,
      locality,
      listing_title,
      message,
      is_email_verified,
      is_duplicate,
      is_billable,
      billing_status,
      credits_charged,
      status
    ) values (
      'vendor',
      null,
      v_request_id,
      v_agent_id,
      null,
      v_uid,
      v_sender_display_name,
      v_city,
      v_locality,
      null,
      v_description,
      v_verified,
      v_duplicate,
      v_is_billable,
      v_billing_status,
      v_credits_charged,
      'new'
    )
    returning id into v_lead_id;

    if v_billing_status = 'charged' then
      insert into public.wallet_entries (
        agent_id,
        lead_id,
        entry_type,
        amount,
        note,
        created_by
      ) values (
        v_agent_id,
        v_lead_id,
        'lead_charge',
        -v_lead_cost,
        'Lead charge: owner vendor lead',
        null
      );
    end if;

    v_matched_count := v_matched_count + 1;
  end loop;

  update public.owner_requests oq
  set matched_agents_count = v_matched_count
  where oq.id = v_request_id;

  -- Never leak agent identifiers, contact info, or wallet balances to the owner.
  return pg_catalog.jsonb_build_object(
    'request_id', v_request_id,
    'matched_agents_count', v_matched_count,
    'owner_email_verified', v_verified
  );
end;
$$;

revoke execute on function public.submit_owner_request(
  text, text, text, integer, integer, integer, text, bigint
) from public, anon;
grant execute on function public.submit_owner_request(
  text, text, text, integer, integer, integer, text, bigint
) to authenticated;

create or replace function public.update_lead_status(
  p_lead_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'unauthorized' using errcode = '28000';
  end if;

  if p_lead_id is null or p_status not in ('new', 'contacted', 'archived') then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  update public.leads l
  set status = p_status
  where l.id = p_lead_id
    and l.agent_id = v_uid;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.update_lead_status(uuid, text) from public, anon;
grant execute on function public.update_lead_status(uuid, text) to authenticated;

-- SECURITY INVOKER helper: RLS on public.inquiries scopes rows to caller's own
-- inquiries (or admin), and listings_public enforces I5/I8/I11 with safe fallback.
create or replace function public.list_my_inquiries_with_listing()
returns table (
  id uuid,
  listing_id uuid,
  listing_title text,
  listing_city text,
  listing_locality text,
  listing_agency_name text,
  listing_cover_thumb_path text,
  message text,
  buyer_email_verified boolean,
  is_duplicate boolean,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    i.id,
    i.listing_id,
    coalesce(lp.title, 'Listing unavailable') as listing_title,
    lp.city as listing_city,
    lp.locality as listing_locality,
    lp.agency_name as listing_agency_name,
    lp.cover_thumb_path as listing_cover_thumb_path,
    i.message,
    i.buyer_email_verified,
    i.is_duplicate,
    i.created_at
  from public.inquiries i
  left join public.listings_public lp on lp.id = i.listing_id
  where i.buyer_id = (select auth.uid())
  order by i.created_at desc, i.id desc;
$$;

revoke execute on function public.list_my_inquiries_with_listing() from public, anon;
grant execute on function public.list_my_inquiries_with_listing() to authenticated;
