-- T1.2: Listings, listing_photos, storage bucket/policies, masked public views,
-- invariant triggers (I5, I6), RLS policies (I1), and admin review RPCs (I16).
-- Builds on 20261221000001_profiles_agents.sql helpers:
--   public.is_admin(), public.is_approved_agent(), public.set_updated_at(),
--   and transaction-local GUC monument.allow_role_change = 'on'.

-- ---------------------------------------------------------------------------
-- 1. Core tables
-- ---------------------------------------------------------------------------
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.profiles (id) on delete restrict,
  title text not null check (pg_catalog.char_length(pg_catalog.btrim(title)) between 3 and 140),
  description text not null default '' check (pg_catalog.char_length(description) <= 4000),
  city text not null check (city in ('Mumbai', 'Delhi NCR', 'Bengaluru', 'Goa')),
  locality text not null check (pg_catalog.char_length(pg_catalog.btrim(locality)) between 2 and 120),
  property_type text not null check (property_type in ('Penthouse', 'Villa', 'Apartment', 'Estate', 'Bungalow', 'Heritage Home')),
  price_rupees bigint check (price_rupees is null or price_rupees > 0),
  price_hidden boolean not null default false,
  area_sqft integer not null check (area_sqft > 0),
  bedrooms integer not null default 1 check (bedrooms >= 0 and bedrooms <= 30),
  bathrooms integer not null default 1 check (bathrooms >= 0 and bathrooms <= 40),
  latitude double precision check (latitude is null or (latitude between -90 and 90)),
  longitude double precision check (longitude is null or (longitude between -180 and 180)),
  features text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft', 'pending_review', 'published', 'rejected', 'archived')),
  review_note text,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default pg_catalog.now(),
  updated_at timestamptz not null default pg_catalog.now()
);

create table public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  agent_id uuid not null references public.profiles (id) on delete restrict,
  storage_path text not null unique,
  thumb_path text not null unique,
  position integer not null default 0 check (position >= 0 and position < 8),
  created_at timestamptz not null default pg_catalog.now()
);

-- ---------------------------------------------------------------------------
-- 2. Indexes on policy, foreign-key, and filter columns
-- ---------------------------------------------------------------------------
create index listings_agent_id_idx on public.listings (agent_id);
create index listings_status_idx on public.listings (status);
create index listings_city_status_idx on public.listings (city, status);
create index listings_property_type_idx on public.listings (property_type);
create index listings_reviewed_by_idx on public.listings (reviewed_by);
create index listings_published_price_idx
  on public.listings (price_rupees)
  where not price_hidden and status = 'published';

create index listing_photos_listing_id_position_idx
  on public.listing_photos (listing_id, position);
create index listing_photos_agent_id_idx
  on public.listing_photos (agent_id);

-- ---------------------------------------------------------------------------
-- 3. updated_at trigger
-- ---------------------------------------------------------------------------
create trigger listings_set_updated_at
  before update on public.listings
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Storage bucket & policies (ADR-010)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('listing-photos', 'listing-photos', true)
on conflict (id) do nothing;

create policy "listing_photos_storage_select_public"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'listing-photos');

create policy "listing_photos_storage_insert_own_agent"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'listing-photos'
    and (select public.is_approved_agent())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "listing_photos_storage_update_own_agent"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'listing-photos'
    and (select public.is_approved_agent())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'listing-photos'
    and (select public.is_approved_agent())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "listing_photos_storage_delete_own_agent"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'listing-photos'
    and (select public.is_approved_agent())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------------
-- 5. Invariant triggers (I5, I6, ADR-017)
-- ---------------------------------------------------------------------------
create or replace function public.enforce_listing_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller_role text := coalesce(
    nullif(nullif(pg_catalog.current_setting('role', true), ''), 'none'),
    session_user::text
  );
  v_allow_status_flag text := coalesce(
    pg_catalog.current_setting('monument.allow_listing_status_change', true),
    ''
  );
  v_is_owner boolean := false;
  v_is_superuser boolean := false;
  v_is_privileged_db_role boolean := false;
  v_photo_count integer := 0;
  v_is_agent_approved boolean := false;
begin
  select pg_catalog.pg_get_userbyid(c.relowner)::text = v_caller_role
    into v_is_owner
    from pg_catalog.pg_class c
    where c.oid = tg_relid;

  select coalesce(r.rolsuper, false)
    into v_is_superuser
    from pg_catalog.pg_roles r
    where r.rolname::text = v_caller_role;

  v_is_privileged_db_role := coalesce(v_is_owner, false) or coalesce(v_is_superuser, false);

  if tg_op = 'INSERT' then
    if not v_is_privileged_db_role then
      if new.agent_id is distinct from (select auth.uid())
         or not (select public.is_approved_agent()) then
        raise exception 'forbidden' using errcode = '42501';
      end if;

      if new.status <> 'draft' then
        raise exception 'forbidden' using errcode = '42501';
      end if;
    end if;

    if new.status in ('pending_review', 'published') then
      -- No photos can exist before the listing row is inserted.
      raise exception 'min_photos_required' using errcode = '23514';
    end if;

    return new;
  end if;

  -- TG_OP = 'UPDATE'
  -- Invariant I6: listing ownership is immutable.
  if new.agent_id is distinct from old.agent_id then
    raise exception 'agent_id_immutable' using errcode = '42501';
  end if;

  if not v_is_privileged_db_role and v_allow_status_flag <> 'on' then
    if new.review_note is distinct from old.review_note
       or new.reviewed_by is distinct from old.reviewed_by
       or new.reviewed_at is distinct from old.reviewed_at then
      raise exception 'forbidden' using errcode = '42501';
    end if;

    if new.status is distinct from old.status then
      if not (
        (old.status = 'draft' and new.status = 'pending_review')
        or (old.status = 'rejected' and new.status in ('pending_review', 'draft'))
        or (old.status = 'pending_review' and new.status = 'draft')
        or (old.status = 'published' and new.status = 'archived')
        or (old.status = 'archived' and new.status = 'draft')
      ) then
        raise exception 'forbidden' using errcode = '42501';
      end if;
    end if;
  end if;

  -- Invariant I5: enforced on every transition into pending_review/published
  -- AND on every edit to an already-published listing (ADR-017: no re-approval).
  if new.status in ('pending_review', 'published') then
    select count(*)::integer
      into v_photo_count
      from public.listing_photos lp
      where lp.listing_id = new.id;

    if v_photo_count < 2 then
      raise exception 'min_photos_required' using errcode = '23514';
    end if;
  end if;

  if new.status = 'published' then
    select exists (
      select 1
      from public.profiles p
      join public.agent_profiles ap on ap.user_id = p.id
      where p.id = new.agent_id
        and p.role = 'agent'
        and ap.status = 'approved'
    )
      into v_is_agent_approved;

    if not v_is_agent_approved then
      raise exception 'not_approved' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_listing_rules() from public, anon, authenticated;

create trigger listings_enforce_rules
  before insert or update on public.listings
  for each row
  execute function public.enforce_listing_rules();

create or replace function public.enforce_listing_photo_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_listing_agent_id uuid;
  v_photo_count integer;
begin
  -- Lock the parent listing row so concurrent inserts cannot exceed 8 photos.
  select l.agent_id
    into v_listing_agent_id
    from public.listings l
    where l.id = new.listing_id
    for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if new.agent_id is distinct from v_listing_agent_id then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select count(*)::integer
    into v_photo_count
    from public.listing_photos lp
    where lp.listing_id = new.listing_id;

  if v_photo_count >= 8 then
    raise exception 'max_photos_exceeded' using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_listing_photo_insert() from public, anon, authenticated;

create trigger listing_photos_enforce_insert
  before insert on public.listing_photos
  for each row
  execute function public.enforce_listing_photo_insert();

create or replace function public.enforce_listing_photo_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_listing_status text;
  v_photo_count integer;
begin
  -- Lock the parent listing row so concurrent deletes cannot drop below 2 photos.
  select l.status
    into v_listing_status
    from public.listings l
    where l.id = old.listing_id
    for update;

  if v_listing_status in ('pending_review', 'published') then
    select count(*)::integer
      into v_photo_count
      from public.listing_photos lp
      where lp.listing_id = old.listing_id;

    if (v_photo_count - 1) < 2 then
      raise exception 'min_photos_required' using errcode = '23514';
    end if;
  end if;

  return old;
end;
$$;

revoke execute on function public.enforce_listing_photo_delete() from public, anon, authenticated;

create trigger listing_photos_enforce_delete
  before delete on public.listing_photos
  for each row
  execute function public.enforce_listing_photo_delete();

-- ---------------------------------------------------------------------------
-- 6. Row Level Security and explicit grants (I1)
-- ---------------------------------------------------------------------------
alter table public.listings enable row level security;
alter table public.listing_photos enable row level security;

revoke all on table public.listings, public.listing_photos from public, anon, authenticated;

grant select, insert, delete on table public.listings to authenticated;
grant update (
  agent_id,
  title,
  description,
  city,
  locality,
  property_type,
  price_rupees,
  price_hidden,
  area_sqft,
  bedrooms,
  bathrooms,
  latitude,
  longitude,
  features,
  status
) on table public.listings to authenticated;

grant select, insert, delete on table public.listing_photos to authenticated;
grant update (position) on table public.listing_photos to authenticated;

create policy "listings_select_own_or_admin"
  on public.listings
  for select
  to authenticated
  using (
    agent_id = (select auth.uid())
    or (select public.is_admin())
  );

create policy "listings_insert_approved_agent"
  on public.listings
  for insert
  to authenticated
  with check (
    agent_id = (select auth.uid())
    and (select public.is_approved_agent())
    and status = 'draft'
  );

create policy "listings_update_own_approved_agent"
  on public.listings
  for update
  to authenticated
  using (
    agent_id = (select auth.uid())
    and (select public.is_approved_agent())
  )
  with check (
    agent_id = (select auth.uid())
    and (select public.is_approved_agent())
  );

create policy "listings_delete_draft_own_or_admin"
  on public.listings
  for delete
  to authenticated
  using (
    (agent_id = (select auth.uid()) and status = 'draft')
    or (select public.is_admin())
  );

create policy "listing_photos_select_own_or_admin"
  on public.listing_photos
  for select
  to authenticated
  using (
    agent_id = (select auth.uid())
    or (select public.is_admin())
  );

create policy "listing_photos_insert_own_approved_agent"
  on public.listing_photos
  for insert
  to authenticated
  with check (
    agent_id = (select auth.uid())
    and (select public.is_approved_agent())
    and exists (
      select 1
      from public.listings l
      where l.id = listing_id
        and l.agent_id = (select auth.uid())
    )
  );

create policy "listing_photos_update_own_approved_agent"
  on public.listing_photos
  for update
  to authenticated
  using (
    agent_id = (select auth.uid())
    and (select public.is_approved_agent())
  )
  with check (
    agent_id = (select auth.uid())
    and (select public.is_approved_agent())
  );

create policy "listing_photos_delete_own_approved_agent"
  on public.listing_photos
  for delete
  to authenticated
  using (
    agent_id = (select auth.uid())
    and (select public.is_approved_agent())
  );

-- ---------------------------------------------------------------------------
-- 7. Masked public read views (DELIBERATE I17 EXCEPTIONS — ADR-014)
-- ---------------------------------------------------------------------------
-- DELIBERATE I17 EXCEPTION (architecture.md §8, ADR-014):
-- security_invoker is intentionally omitted (defaults to owner rights) so `anon`
-- and buyers can read published listings without gaining access to base tables.
-- Enforces I5 (published, approved agent, >= 2 photos), I8 (no agent email/phone),
-- and I11 (price_rupees masked to NULL when price_hidden = true).
-- Covered by supabase/tests/02_listings_rls.sql.
create or replace view public.listings_public as
select
  l.id,
  l.agent_id,
  a.name as agency_name,
  p.display_name as agent_display_name,
  a.rera_number as agency_rera_number,
  l.title,
  l.description,
  l.city,
  l.locality,
  l.property_type,
  case when l.price_hidden then null else l.price_rupees end as price_rupees,
  l.price_hidden,
  l.area_sqft,
  l.bedrooms,
  l.bathrooms,
  l.latitude,
  l.longitude,
  l.features,
  l.created_at,
  l.updated_at,
  cover.storage_path as cover_photo_path,
  cover.thumb_path as cover_thumb_path,
  stats.photo_count
from public.listings l
join public.profiles p on p.id = l.agent_id
join public.agent_profiles ap on ap.user_id = l.agent_id
join public.agencies a on a.id = ap.agency_id
join lateral (
  select count(*)::integer as photo_count
  from public.listing_photos lp
  where lp.listing_id = l.id
) stats on stats.photo_count >= 2
left join lateral (
  select lp.storage_path, lp.thumb_path
  from public.listing_photos lp
  where lp.listing_id = l.id
  order by lp.position asc, lp.created_at asc, lp.id asc
  limit 1
) cover on true
where l.status = 'published'
  and p.role = 'agent'
  and ap.status = 'approved';

comment on view public.listings_public is
  'Deliberate I17 exception (ADR-014): published listings of approved agents with >= 2 photos, masks price_rupees when price_hidden = true (I11), omits agent email/phone (I8).';

revoke all on table public.listings_public from public;
grant select on table public.listings_public to anon, authenticated;

-- DELIBERATE I17 EXCEPTION (architecture.md §8, ADR-014):
-- security_invoker is intentionally omitted so `anon` and buyers can read photos
-- only for published listings of approved agents with >= 2 photos (I5).
-- Covered by supabase/tests/02_listings_rls.sql.
create or replace view public.listing_photos_public as
select
  lp.id,
  lp.listing_id,
  lp.storage_path,
  lp.thumb_path,
  lp.position,
  lp.created_at
from public.listing_photos lp
join public.listings l on l.id = lp.listing_id
join public.profiles p on p.id = l.agent_id
join public.agent_profiles ap on ap.user_id = l.agent_id
where l.status = 'published'
  and p.role = 'agent'
  and ap.status = 'approved'
  and (
    select count(*)
    from public.listing_photos lp2
    where lp2.listing_id = l.id
  ) >= 2;

comment on view public.listing_photos_public is
  'Deliberate I17 exception (ADR-014): photos belonging only to published listings of approved agents with >= 2 photos (I5).';

revoke all on table public.listing_photos_public from public;
grant select on table public.listing_photos_public to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 8. Admin RPCs (I16: SECURITY DEFINER, search_path = '', admin-checked)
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
end;
$$;

revoke execute on function public.approve_agent(uuid, text) from public, anon;
grant execute on function public.approve_agent(uuid, text) to authenticated;

create or replace function public.reject_agent(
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
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.agent_profiles ap
  set
    status = 'rejected',
    review_note = v_note,
    reviewed_by = v_admin_id,
    reviewed_at = pg_catalog.now()
  where ap.id = p_agent_profile_id;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.reject_agent(uuid, text) from public, anon;
grant execute on function public.reject_agent(uuid, text) to authenticated;

create or replace function public.review_listing(
  p_listing_id uuid,
  p_decision text,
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
  v_agent_id uuid;
  v_photo_count integer := 0;
  v_is_agent_approved boolean := false;
begin
  if not (select public.is_admin()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_decision not in ('published', 'rejected') then
    raise exception 'invalid_input' using errcode = '23514';
  end if;

  select l.agent_id
    into v_agent_id
    from public.listings l
    where l.id = p_listing_id
    for update;

  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if p_decision = 'published' then
    select exists (
      select 1
      from public.profiles p
      join public.agent_profiles ap on ap.user_id = p.id
      where p.id = v_agent_id
        and p.role = 'agent'
        and ap.status = 'approved'
    )
      into v_is_agent_approved;

    if not v_is_agent_approved then
      raise exception 'not_approved' using errcode = '42501';
    end if;

    select count(*)::integer
      into v_photo_count
      from public.listing_photos lp
      where lp.listing_id = p_listing_id;

    if v_photo_count < 2 then
      raise exception 'min_photos_required' using errcode = '23514';
    end if;
  end if;

  perform pg_catalog.set_config('monument.allow_listing_status_change', 'on', true);

  update public.listings l
  set
    status = p_decision,
    review_note = v_note,
    reviewed_by = v_admin_id,
    reviewed_at = pg_catalog.now()
  where l.id = p_listing_id;
end;
$$;

revoke execute on function public.review_listing(uuid, text, text) from public, anon;
grant execute on function public.review_listing(uuid, text, text) to authenticated;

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
    'total_leads', 0
  );
end;
$$;

revoke execute on function public.get_admin_overview_totals() from public, anon;
grant execute on function public.get_admin_overview_totals() to authenticated;
