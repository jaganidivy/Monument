-- pgTAP tests for Phase 3 (Expo Go) migration 20261221000005_phase3_alerts_valuation.sql:
--   T3.1 saved_searches & notifications (RLS own-rows-only, I1, I5, I11, check_saved_search_alerts, mark_all_notifications_read)
--   T3.2 get_listing_valuation_estimate (ADR-008, anon exception, I5, I11, min sample size = 3)
-- Run with: supabase test db

begin;

select plan(39);

-- ---------------------------------------------------------------------------
-- 1. RLS enabled on new tables (I1)
-- ---------------------------------------------------------------------------
select ok(
  (select c.relrowsecurity from pg_catalog.pg_class c
   join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'saved_searches'),
  'RLS is enabled on public.saved_searches'
);

select ok(
  (select c.relrowsecurity from pg_catalog.pg_class c
   join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'notifications'),
  'RLS is enabled on public.notifications'
);

-- ---------------------------------------------------------------------------
-- 2. Seed fictional demo users, agencies, agents, and listings
-- ---------------------------------------------------------------------------
insert into auth.users (
  id,
  instance_id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
) values
  (
    'aa330000-1111-4111-8111-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'p3-agent1@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Kavita Rao"}'::jsonb,
    now(),
    now()
  ),
  (
    'aa330000-1111-4111-8111-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'p3-agent2@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Siddharth Menon"}'::jsonb,
    now(),
    now()
  ),
  (
    'bb330000-2222-4222-8222-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'p3-buyer1@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Nandini Iyer"}'::jsonb,
    now(),
    now()
  ),
  (
    'bb330000-2222-4222-8222-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'p3-buyer2@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Arjun Kapoor"}'::jsonb,
    now(),
    now()
  ),
  (
    'dd330000-3333-4333-8333-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'p3-owner1@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Tara Deshmukh"}'::jsonb,
    now(),
    now()
  ),
  (
    'cc330000-4444-4444-8444-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'p3-admin1@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Phase 3 Admin"}'::jsonb,
    now(),
    now()
  );

update public.profiles set role = 'admin' where id = 'cc330000-4444-4444-8444-000000000001';
update public.profiles set role = 'owner' where id = 'dd330000-3333-4333-8333-000000000001';

insert into public.agencies (id, name, city, rera_number) values
  ('ee330000-0000-4000-8000-000000000001', 'Worli Horizon Estates', 'Mumbai', 'A51900003301'),
  ('ee330000-0000-4000-8000-000000000002', 'Lavelle Crown Realty', 'Bengaluru', 'PRM/KA/RERA/3302');

insert into public.agent_profiles (id, user_id, agency_id, status) values
  ('ff330000-0000-4000-8000-000000000001', 'aa330000-1111-4111-8111-000000000001', 'ee330000-0000-4000-8000-000000000001', 'pending'),
  ('ff330000-0000-4000-8000-000000000002', 'aa330000-1111-4111-8111-000000000002', 'ee330000-0000-4000-8000-000000000002', 'pending');

-- Listings:
--   l1: Mumbai Penthouse, visible 10 Cr / 5000 sqft = 20,000 psf (4 bed)
--   l2: Mumbai Penthouse, visible 12 Cr / 4000 sqft = 30,000 psf (4 bed)
--   l3: Mumbai Penthouse, visible 16 Cr / 4000 sqft = 40,000 psf (5 bed)
--       -> avg psf across (l1, l2, l3) = 30,000 psf
--   l4: Mumbai Penthouse, HIDDEN 90 Cr / 5000 sqft (4 bed) -> MUST be excluded from avg & price filters (I11)
--   l5: Mumbai Penthouse, DRAFT (0 photos), visible 50 Cr / 2000 sqft (3 bed) -> MUST be excluded (I5)
--   l6: Bengaluru Villa, visible 20 Cr / 5000 sqft (4 bed)
--   l7: Bengaluru Villa, visible 24 Cr / 6000 sqft (4 bed) -> only 2 comparables (< 3)
insert into public.listings (
  id, agent_id, title, description, city, locality, property_type,
  price_rupees, price_hidden, area_sqft, bedrooms, bathrooms, status
) values
  ('50000000-0000-4000-8000-000000000001', 'aa330000-1111-4111-8111-000000000001', 'Marine Drive Glasshouse', 'Sea-facing duplex penthouse.', 'Mumbai', 'Marine Drive', 'Penthouse', 100000000, false, 5000, 4, 5, 'draft'),
  ('50000000-0000-4000-8000-000000000002', 'aa330000-1111-4111-8111-000000000001', 'Worli Apex Residence', 'Corner penthouse with private deck.', 'Mumbai', 'Worli', 'Penthouse', 120000000, false, 4000, 4, 4, 'draft'),
  ('50000000-0000-4000-8000-000000000003', 'aa330000-1111-4111-8111-000000000001', 'Malabar Crest Crown', 'Full-floor penthouse above the bay.', 'Mumbai', 'Malabar Hill', 'Penthouse', 160000000, false, 4000, 5, 6, 'draft'),
  ('50000000-0000-4000-8000-000000000004', 'aa330000-1111-4111-8111-000000000001', 'Private Cuffe Parade Skyhome', 'Discreet off-market listing.', 'Mumbai', 'Cuffe Parade', 'Penthouse', 900000000, true, 5000, 4, 5, 'draft'),
  ('50000000-0000-4000-8000-000000000005', 'aa330000-1111-4111-8111-000000000001', 'Unpublished Draft Penthouse', 'Draft with no photos.', 'Mumbai', 'Pali Hill', 'Penthouse', 500000000, false, 2000, 4, 4, 'draft'),
  ('50000000-0000-4000-8000-000000000006', 'aa330000-1111-4111-8111-000000000002', 'Sadashivanagar Canopy Villa', 'Garden villa on quiet avenue.', 'Bengaluru', 'Sadashivanagar', 'Villa', 200000000, false, 5000, 4, 5, 'draft'),
  ('50000000-0000-4000-8000-000000000007', 'aa330000-1111-4111-8111-000000000002', 'Koramangala Estate Villa', 'Courtyard villa with plunge pool.', 'Bengaluru', 'Koramangala', 'Villa', 240000000, false, 6000, 4, 5, 'draft');

insert into public.listing_photos (listing_id, agent_id, storage_path, thumb_path, position) values
  ('50000000-0000-4000-8000-000000000001', 'aa330000-1111-4111-8111-000000000001', 'p3/l1/1.jpg', 'p3/l1/1t.jpg', 0),
  ('50000000-0000-4000-8000-000000000001', 'aa330000-1111-4111-8111-000000000001', 'p3/l1/2.jpg', 'p3/l1/2t.jpg', 1),
  ('50000000-0000-4000-8000-000000000002', 'aa330000-1111-4111-8111-000000000001', 'p3/l2/1.jpg', 'p3/l2/1t.jpg', 0),
  ('50000000-0000-4000-8000-000000000002', 'aa330000-1111-4111-8111-000000000001', 'p3/l2/2.jpg', 'p3/l2/2t.jpg', 1),
  ('50000000-0000-4000-8000-000000000003', 'aa330000-1111-4111-8111-000000000001', 'p3/l3/1.jpg', 'p3/l3/1t.jpg', 0),
  ('50000000-0000-4000-8000-000000000003', 'aa330000-1111-4111-8111-000000000001', 'p3/l3/2.jpg', 'p3/l3/2t.jpg', 1),
  ('50000000-0000-4000-8000-000000000004', 'aa330000-1111-4111-8111-000000000001', 'p3/l4/1.jpg', 'p3/l4/1t.jpg', 0),
  ('50000000-0000-4000-8000-000000000004', 'aa330000-1111-4111-8111-000000000001', 'p3/l4/2.jpg', 'p3/l4/2t.jpg', 1),
  ('50000000-0000-4000-8000-000000000006', 'aa330000-1111-4111-8111-000000000002', 'p3/l6/1.jpg', 'p3/l6/1t.jpg', 0),
  ('50000000-0000-4000-8000-000000000006', 'aa330000-1111-4111-8111-000000000002', 'p3/l6/2.jpg', 'p3/l6/2t.jpg', 1),
  ('50000000-0000-4000-8000-000000000007', 'aa330000-1111-4111-8111-000000000002', 'p3/l7/1.jpg', 'p3/l7/1t.jpg', 0),
  ('50000000-0000-4000-8000-000000000007', 'aa330000-1111-4111-8111-000000000002', 'p3/l7/2.jpg', 'p3/l7/2t.jpg', 1);

select set_config('request.jwt.claim.sub', 'cc330000-4444-4444-8444-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"cc330000-4444-4444-8444-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select public.approve_agent('ff330000-0000-4000-8000-000000000001', 'Approved');
select public.approve_agent('ff330000-0000-4000-8000-000000000002', 'Approved');
select public.review_listing('50000000-0000-4000-8000-000000000001', 'published', 'Live');
select public.review_listing('50000000-0000-4000-8000-000000000002', 'published', 'Live');
select public.review_listing('50000000-0000-4000-8000-000000000003', 'published', 'Live');
select public.review_listing('50000000-0000-4000-8000-000000000004', 'published', 'Live');
select public.review_listing('50000000-0000-4000-8000-000000000006', 'published', 'Live');
select public.review_listing('50000000-0000-4000-8000-000000000007', 'published', 'Live');

-- ---------------------------------------------------------------------------
-- 3. Anon access rules (I1, I16) & T3.2 Valuation Estimate
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}'::text, true);
set local role anon;

select throws_ok($$select * from public.saved_searches$$, '42501', null, 'anon cannot read public.saved_searches');
select throws_ok($$select * from public.notifications$$, '42501', null, 'anon cannot read public.notifications');
select throws_ok($$select public.check_saved_search_alerts()$$, '42501', null, 'anon cannot call check_saved_search_alerts');
select throws_ok($$select public.mark_all_notifications_read()$$, '42501', null, 'anon cannot call mark_all_notifications_read');

-- Deliberate signed-out browse exception: anon CAN call get_listing_valuation_estimate
select is(
  public.get_listing_valuation_estimate('50000000-0000-4000-8000-000000000004'),
  jsonb_build_object(
    'listing_id', '50000000-0000-4000-8000-000000000004'::uuid,
    'city', 'Mumbai',
    'property_type', 'Penthouse',
    'scope', 'city_and_type',
    'sample_count', 3,
    'min_sample_size', 3,
    'insufficient_sample', false,
    'avg_price_per_sqft', 30000,
    'estimated_rupees', 150000000,
    'is_demo_estimate', true
  ),
  'anon valuation for hidden-price l4 uses only visible comparables (I11)'
);

select is(
  (
    select array_agg(k order by k)
    from jsonb_object_keys(public.get_listing_valuation_estimate('50000000-0000-4000-8000-000000000004')) as k
  ),
  array[
    'avg_price_per_sqft',
    'city',
    'estimated_rupees',
    'insufficient_sample',
    'is_demo_estimate',
    'listing_id',
    'min_sample_size',
    'property_type',
    'sample_count',
    'scope'
  ],
  'valuation response exposes only aggregate demo fields (no comparable IDs or hidden prices)'
);

select is(
  public.get_listing_valuation_estimate('50000000-0000-4000-8000-000000000006'),
  jsonb_build_object(
    'listing_id', '50000000-0000-4000-8000-000000000006'::uuid,
    'city', 'Bengaluru',
    'property_type', 'Villa',
    'scope', 'city_and_type',
    'sample_count', 2,
    'min_sample_size', 3,
    'insufficient_sample', true,
    'avg_price_per_sqft', null,
    'estimated_rupees', null,
    'is_demo_estimate', true
  ),
  'valuation returns insufficient_sample when fewer than 3 comparables exist'
);

select throws_ok(
  $$select public.get_listing_valuation_estimate('50000000-0000-4000-8000-000000000005')$$,
  'P0002',
  'not_found',
  'valuation rejects unpublished draft listing (I5)'
);

-- ---------------------------------------------------------------------------
-- 4. Valuation I11 Airtightness: mutating hidden price changes NOTHING
-- ---------------------------------------------------------------------------
reset role;
update public.listings
set price_rupees = 2500000000
where id = '50000000-0000-4000-8000-000000000004';

select set_config('request.jwt.claim.sub', 'bb330000-2222-4222-8222-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bb330000-2222-4222-8222-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is(
  public.get_listing_valuation_estimate('50000000-0000-4000-8000-000000000004') ->> 'estimated_rupees',
  '150000000',
  'changing hidden listing price does not alter its own valuation estimate (I11)'
);

select is(
  (public.get_listing_valuation_estimate('50000000-0000-4000-8000-000000000001') ->> 'sample_count')::int,
  3,
  'valuation excludes hidden-price l4 and draft l5 from sample_count'
);

-- ---------------------------------------------------------------------------
-- 5. T3.1 Saved Searches RLS & Validation
-- ---------------------------------------------------------------------------
select lives_ok(
  $$insert into public.saved_searches (
      id, user_id, label, city, property_type, min_price_rupees, max_price_rupees, min_bedrooms, is_active
    ) values (
      '60000000-0000-4000-8000-000000000001',
      'bb330000-2222-4222-8222-000000000001',
      'Mumbai Penthouses 5-20 Cr',
      'Mumbai',
      'Penthouse',
      50000000,
      200000000,
      4,
      true
    )$$,
  'buyer 1 can create own price-filtered saved search'
);

select throws_ok(
  $$insert into public.saved_searches (user_id, label, city)
    values ('bb330000-2222-4222-8222-000000000002', 'Spoofed search', 'Mumbai')$$,
  '42501',
  null,
  'buyer 1 cannot insert saved search for buyer 2'
);

select throws_ok(
  $$insert into public.saved_searches (user_id, label, min_price_rupees, max_price_rupees)
    values ('bb330000-2222-4222-8222-000000000001', 'Inverted range', 200000000, 100000000)$$,
  '23514',
  null,
  'saved search rejects min_price_rupees > max_price_rupees'
);

select throws_ok(
  $$insert into public.saved_searches (user_id, label, city)
    values ('bb330000-2222-4222-8222-000000000001', 'Bad city', 'Pune')$$,
  '23514',
  null,
  'saved search rejects unsupported city'
);

select throws_ok(
  $$insert into public.saved_searches (user_id, label)
    values ('bb330000-2222-4222-8222-000000000001', 'A')$$,
  '23514',
  null,
  'saved search rejects label shorter than 2 chars'
);

insert into public.saved_searches (
  id, user_id, label, city, property_type, min_price_rupees, max_price_rupees, min_bedrooms, is_active
) values
  (
    '60000000-0000-4000-8000-000000000002',
    'bb330000-2222-4222-8222-000000000001',
    'All Mumbai Penthouses',
    'Mumbai',
    'Penthouse',
    null,
    null,
    4,
    true
  ),
  (
    '60000000-0000-4000-8000-000000000003',
    'bb330000-2222-4222-8222-000000000001',
    'Paused Bengaluru Villas',
    'Bengaluru',
    'Villa',
    null,
    null,
    4,
    false
  );

select ok(
  exists (
    select 1 from public.saved_searches where id = '60000000-0000-4000-8000-000000000002'
  ),
  'buyer 1 can create unfiltered saved search'
);

select ok(
  exists (
    select 1 from public.saved_searches where id = '60000000-0000-4000-8000-000000000003' and not is_active
  ),
  'buyer 1 can create paused saved search'
);

select throws_ok(
  $$update public.saved_searches set last_checked_at = '2020-01-01'::timestamptz where id = '60000000-0000-4000-8000-000000000001'$$,
  '42501',
  null,
  'buyer 1 cannot directly modify saved_searches.last_checked_at'
);

-- Buyer 2 isolation and hidden-price binary-search probe
reset role;
select set_config('request.jwt.claim.sub', 'bb330000-2222-4222-8222-000000000002', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bb330000-2222-4222-8222-000000000002","role":"authenticated"}'::text,
  true
);
set local role authenticated;

insert into public.saved_searches (
  id, user_id, label, city, property_type, min_price_rupees, max_price_rupees, min_bedrooms, is_active
) values (
  '60000000-0000-4000-8000-000000000004',
  'bb330000-2222-4222-8222-000000000002',
  'Probe Hidden 250 Cr',
  'Mumbai',
  'Penthouse',
  2000000000,
  3000000000,
  4,
  true
);

select is(
  (select count(*)::int from public.saved_searches),
  1,
  'buyer 2 sees only own saved searches'
);

select lives_ok(
  $$update public.saved_searches set is_active = false where id = '60000000-0000-4000-8000-000000000001'$$,
  'cross-user update executes safely without touching buyer 1 row'
);

select lives_ok(
  $$delete from public.saved_searches where id = '60000000-0000-4000-8000-000000000001'$$,
  'cross-user delete executes safely without removing buyer 1 row'
);

reset role;
select ok(
  exists (
    select 1 from public.saved_searches
    where id = '60000000-0000-4000-8000-000000000001' and is_active = true
  ),
  'buyer 1 saved search remains intact and active after buyer 2 attempts'
);

-- ---------------------------------------------------------------------------
-- 6. T3.1 check_saved_search_alerts(), I11 & Notifications Lifecycle
-- ---------------------------------------------------------------------------
update public.saved_searches
set last_checked_at = now() - interval '1 hour';

select set_config('request.jwt.claim.sub', 'bb330000-2222-4222-8222-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bb330000-2222-4222-8222-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

-- ss1 matches l1, l2, l3 (3); ss2 matches l1, l2, l3, l4 (4); ss3 paused (0) -> 7 total
select is(
  public.check_saved_search_alerts(),
  7,
  'check_saved_search_alerts creates 7 alerts (excludes hidden l4 from price-filtered ss1, draft l5, and paused ss3)'
);

select is(
  public.check_saved_search_alerts(),
  0,
  'second check_saved_search_alerts call is idempotent and returns 0'
);

select is_empty(
  $$select 1 from public.notifications where listing_id = '50000000-0000-4000-8000-000000000005'$$,
  'no notification created for unpublished draft listing (I5)'
);

select is_empty(
  $$select 1 from public.notifications
    where saved_search_id = '60000000-0000-4000-8000-000000000001'
      and listing_id = '50000000-0000-4000-8000-000000000004'$$,
  'price-filtered saved search never alerts on price_hidden listing (I11)'
);

select is_empty(
  $$select 1 from public.notifications
    where listing_id = '50000000-0000-4000-8000-000000000004'
      and (
        title like '%2500000000%' or body like '%2500000000%'
        or title like '%900000000%' or body like '%900000000%'
        or title like '%250%' or body like '%250%'
      )$$,
  'unfiltered alert for hidden-price listing never leaks price text (I11)'
);

select throws_ok(
  $$insert into public.notifications (user_id, title, body)
    values ('bb330000-2222-4222-8222-000000000001', 'Forged', 'Forged body')$$,
  '42501',
  null,
  'client cannot directly INSERT into public.notifications'
);

select throws_ok(
  $$update public.notifications set title = 'Tampered' where user_id = 'bb330000-2222-4222-8222-000000000001'$$,
  '42501',
  null,
  'client cannot directly UPDATE notifications.title'
);

update public.notifications
set is_read = true
where id = (
  select id from public.notifications
  where user_id = 'bb330000-2222-4222-8222-000000000001'
  order by created_at asc, id asc
  limit 1
);

select is(
  (select count(*)::int from public.notifications where user_id = 'bb330000-2222-4222-8222-000000000001' and not is_read),
  6,
  'buyer 1 can mark a single own notification read'
);

select public.mark_all_notifications_read();

select is(
  (select count(*)::int from public.notifications where user_id = 'bb330000-2222-4222-8222-000000000001' and not is_read),
  0,
  'mark_all_notifications_read marks all own notifications read'
);

-- Buyer 2 probe bracketing hidden l4's true price returns 0 alerts
reset role;
select set_config('request.jwt.claim.sub', 'bb330000-2222-4222-8222-000000000002', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bb330000-2222-4222-8222-000000000002","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is(
  public.check_saved_search_alerts(),
  0,
  'price-filtered saved search bracketing hidden listing returns 0 alerts (I11)'
);

select is(
  (select count(*)::int from public.notifications),
  0,
  'buyer 2 cannot see buyer 1 notifications'
);

-- Delete cascade & role isolation
reset role;
select set_config('request.jwt.claim.sub', 'bb330000-2222-4222-8222-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bb330000-2222-4222-8222-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

delete from public.saved_searches where id = '60000000-0000-4000-8000-000000000003';
select is(
  (select count(*)::int from public.saved_searches),
  2,
  'buyer 1 can delete own saved search'
);

delete from public.saved_searches where id = '60000000-0000-4000-8000-000000000001';
select is(
  (select count(*)::int from public.notifications),
  4,
  'deleting saved search cascades and removes only its notifications'
);

-- Owner can create own saved search & check alerts
reset role;
select set_config('request.jwt.claim.sub', 'dd330000-3333-4333-8333-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"dd330000-3333-4333-8333-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select lives_ok(
  $$insert into public.saved_searches (user_id, label, city)
    values ('dd330000-3333-4333-8333-000000000001', 'Owner Watchlist', 'Mumbai')$$,
  'owner role can manage own saved searches'
);

-- Agent 1 cannot read buyer 1 saved searches
reset role;
select set_config('request.jwt.claim.sub', 'aa330000-1111-4111-8111-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"aa330000-1111-4111-8111-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is(
  (select count(*)::int from public.saved_searches),
  0,
  'agent 1 cannot see other users saved searches'
);

select * from finish();

rollback;
