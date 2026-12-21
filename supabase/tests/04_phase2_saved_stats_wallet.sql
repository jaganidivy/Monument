-- pgTAP tests for Phase 2 migration 20261221000004_phase2_saved_stats_wallet.sql:
--   T2.1 saved_listings (RLS buyer-own-only, sync_listing_saves_counter trigger)
--   T2.2 listing_counters (RLS agent-own/admin-only, record_listing_view anon exception, get_agent_listing_stats)
--   T2.3 wallet RPCs (request_demo_wallet_top_up, get_my_wallet_summary)
-- Run with: supabase test db

begin;

select plan(35);

-- ---------------------------------------------------------------------------
-- 1. RLS enabled on new tables (I1)
-- ---------------------------------------------------------------------------
select ok(
  (select c.relrowsecurity from pg_catalog.pg_class c
   join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'saved_listings'),
  'RLS is enabled on public.saved_listings'
);

select ok(
  (select c.relrowsecurity from pg_catalog.pg_class c
   join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'listing_counters'),
  'RLS is enabled on public.listing_counters'
);

-- ---------------------------------------------------------------------------
-- 2. Seed fictional demo users, agencies, agents, listings, and leads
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
    'aa220000-1111-4111-8111-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'p2-agent1@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Kavita Nair"}'::jsonb,
    now(),
    now()
  ),
  (
    'aa220000-1111-4111-8111-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'p2-agent2@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Rohan Kulkarni"}'::jsonb,
    now(),
    now()
  ),
  (
    'aa220000-1111-4111-8111-000000000003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'p2-agent-pending@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Pending Agent"}'::jsonb,
    now(),
    now()
  ),
  (
    'bb220000-2222-4222-8222-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'p2-buyer1@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Meera Joshi"}'::jsonb,
    now(),
    now()
  ),
  (
    'bb220000-2222-4222-8222-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'p2-buyer2@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Dev Patel"}'::jsonb,
    now(),
    now()
  ),
  (
    'dd220000-3333-4333-8333-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'p2-owner@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Vikram Shah"}'::jsonb,
    now(),
    now()
  ),
  (
    'cc220000-4444-4444-8444-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'p2-admin@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Phase 2 Admin"}'::jsonb,
    now(),
    now()
  );

update public.profiles set role = 'admin' where id = 'cc220000-4444-4444-8444-000000000001';
update public.profiles set role = 'owner' where id = 'dd220000-3333-4333-8333-000000000001';

insert into public.agencies (id, name, city, rera_number) values
  ('ee220000-0000-4000-8000-000000000001', 'Malabar Crest Advisory', 'Mumbai', 'A51900002201'),
  ('ee220000-0000-4000-8000-000000000002', 'Indiranagar Estates', 'Bengaluru', 'PRM/KA/RERA/2202'),
  ('ee220000-0000-4000-8000-000000000003', 'Pending Advisory', 'Goa', null);

insert into public.agent_profiles (id, user_id, agency_id, status) values
  ('ff220000-0000-4000-8000-000000000001', 'aa220000-1111-4111-8111-000000000001', 'ee220000-0000-4000-8000-000000000001', 'pending'),
  ('ff220000-0000-4000-8000-000000000002', 'aa220000-1111-4111-8111-000000000002', 'ee220000-0000-4000-8000-000000000002', 'pending'),
  ('ff220000-0000-4000-8000-000000000003', 'aa220000-1111-4111-8111-000000000003', 'ee220000-0000-4000-8000-000000000003', 'pending');

-- Listings: l1 (published, agent1, 2 photos), l2 (draft, agent1, 0 photos), l3 (published, agent2, 2 photos)
insert into public.listings (
  id, agent_id, title, description, city, locality, property_type,
  price_rupees, price_hidden, area_sqft, bedrooms, bathrooms, status
) values
  (
    '40000000-0000-4000-8000-000000000001',
    'aa220000-1111-4111-8111-000000000001',
    'Sea Crest Residence',
    'Panoramic Arabian Sea views with double-height living room and private deck.',
    'Mumbai',
    'Worli',
    'Penthouse',
    350000000,
    false,
    5800,
    4,
    5,
    'draft'
  ),
  (
    '40000000-0000-4000-8000-000000000002',
    'aa220000-1111-4111-8111-000000000001',
    'Quiet Courtyard Draft',
    'Still preparing photography for this residence.',
    'Mumbai',
    'Pali Hill',
    'Bungalow',
    240000000,
    true,
    4200,
    4,
    4,
    'draft'
  ),
  (
    '40000000-0000-4000-8000-000000000003',
    'aa220000-1111-4111-8111-000000000002',
    'Indiranagar Sky Villa',
    'Corner penthouse overlooking mature canopy avenues.',
    'Bengaluru',
    'Indiranagar',
    'Villa',
    180000000,
    false,
    4600,
    4,
    5,
    'draft'
  );

insert into public.listing_photos (listing_id, agent_id, storage_path, thumb_path, position) values
  ('40000000-0000-4000-8000-000000000001', 'aa220000-1111-4111-8111-000000000001', 'p2/l1/1.jpg', 'p2/l1/1t.jpg', 0),
  ('40000000-0000-4000-8000-000000000001', 'aa220000-1111-4111-8111-000000000001', 'p2/l1/2.jpg', 'p2/l1/2t.jpg', 1),
  ('40000000-0000-4000-8000-000000000003', 'aa220000-1111-4111-8111-000000000002', 'p2/l3/1.jpg', 'p2/l3/1t.jpg', 0),
  ('40000000-0000-4000-8000-000000000003', 'aa220000-1111-4111-8111-000000000002', 'p2/l3/2.jpg', 'p2/l3/2t.jpg', 1);

-- Admin approves agent1 and agent2, publishes l1 and l3
select set_config('request.jwt.claim.sub', 'cc220000-4444-4444-8444-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"cc220000-4444-4444-8444-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select public.approve_agent('ff220000-0000-4000-8000-000000000001', 'Approved');
select public.approve_agent('ff220000-0000-4000-8000-000000000002', 'Approved');
select public.review_listing('40000000-0000-4000-8000-000000000001', 'published', 'Live');
select public.review_listing('40000000-0000-4000-8000-000000000003', 'published', 'Live');

-- ---------------------------------------------------------------------------
-- 3. Anon access rules (I1, I16): blocked except record_listing_view
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}'::text, true);
set local role anon;

select throws_ok($$select * from public.saved_listings$$, '42501', null, 'anon cannot read public.saved_listings');
select throws_ok($$select * from public.listing_counters$$, '42501', null, 'anon cannot read public.listing_counters');
select throws_ok($$select * from public.get_agent_listing_stats()$$, '42501', null, 'anon cannot call get_agent_listing_stats');
select throws_ok($$select public.request_demo_wallet_top_up(50)$$, '42501', null, 'anon cannot call request_demo_wallet_top_up');
select throws_ok($$select public.get_my_wallet_summary()$$, '42501', null, 'anon cannot call get_my_wallet_summary');

-- Deliberate signed-out browse exception: anon CAN record a view on published listing
select lives_ok(
  $$select public.record_listing_view('40000000-0000-4000-8000-000000000001')$$,
  'anon can call record_listing_view on a published listing'
);

-- Draft listing view is a no-op
select public.record_listing_view('40000000-0000-4000-8000-000000000002');

reset role;
select is(
  (select views_count from public.listing_counters where listing_id = '40000000-0000-4000-8000-000000000001'),
  1,
  'record_listing_view incremented views_count to 1 for published listing'
);

select is_empty(
  $$select 1 from public.listing_counters where listing_id = '40000000-0000-4000-8000-000000000002'$$,
  'record_listing_view is a no-op for draft listing'
);

-- ---------------------------------------------------------------------------
-- 4. T2.1 Saved Homes RLS & saves_count trigger
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', 'bb220000-2222-4222-8222-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bb220000-2222-4222-8222-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select lives_ok(
  $$insert into public.saved_listings (user_id, listing_id)
    values ('bb220000-2222-4222-8222-000000000001', '40000000-0000-4000-8000-000000000001')$$,
  'buyer 1 can save a published listing'
);

select throws_ok(
  $$insert into public.saved_listings (user_id, listing_id)
    values ('bb220000-2222-4222-8222-000000000002', '40000000-0000-4000-8000-000000000001')$$,
  '42501',
  null,
  'buyer 1 cannot insert saved_listings row for buyer 2'
);

select throws_ok(
  $$insert into public.saved_listings (user_id, listing_id)
    values ('bb220000-2222-4222-8222-000000000001', '40000000-0000-4000-8000-000000000002')$$,
  '42501',
  null,
  'buyer 1 cannot save an unpublished draft listing'
);

select is_empty(
  $$select 1 from public.listing_counters$$,
  'buyer cannot read public.listing_counters directly'
);

-- Buyer 1 submits a verified inquiry (charges agent 1 -5 credits, balance 45)
select public.submit_inquiry(
  '40000000-0000-4000-8000-000000000001',
  'Requesting a private walkthrough of Sea Crest Residence.'
);

-- Buyer 2 saves l1 too, and cannot see buyer 1 saved rows
reset role;
select set_config('request.jwt.claim.sub', 'bb220000-2222-4222-8222-000000000002', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bb220000-2222-4222-8222-000000000002","role":"authenticated"}'::text,
  true
);
set local role authenticated;

insert into public.saved_listings (user_id, listing_id)
values ('bb220000-2222-4222-8222-000000000002', '40000000-0000-4000-8000-000000000001');

select is(
  (select count(*)::int from public.saved_listings),
  1,
  'buyer 2 sees only own saved_listings rows'
);

-- Verify saves_count incremented to 2
reset role;
select is(
  (select saves_count from public.listing_counters where listing_id = '40000000-0000-4000-8000-000000000001'),
  2,
  'sync_listing_saves_counter incremented saves_count to 2'
);

-- Buyer 2 unsaves l1 -> decrements to 1
select set_config('request.jwt.claim.sub', 'bb220000-2222-4222-8222-000000000002', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bb220000-2222-4222-8222-000000000002","role":"authenticated"}'::text,
  true
);
set local role authenticated;

delete from public.saved_listings
where user_id = 'bb220000-2222-4222-8222-000000000002'
  and listing_id = '40000000-0000-4000-8000-000000000001';

reset role;
select is(
  (select saves_count from public.listing_counters where listing_id = '40000000-0000-4000-8000-000000000001'),
  1,
  'sync_listing_saves_counter decremented saves_count to 1 on delete'
);

-- Owner cannot save listings (buyer only)
select set_config('request.jwt.claim.sub', 'dd220000-3333-4333-8333-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"dd220000-3333-4333-8333-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select throws_ok(
  $$insert into public.saved_listings (user_id, listing_id)
    values ('dd220000-3333-4333-8333-000000000001', '40000000-0000-4000-8000-000000000001')$$,
  '42501',
  null,
  'owner cannot insert into public.saved_listings (buyer only)'
);

-- ---------------------------------------------------------------------------
-- 5. Non-agent and pending agent denied on stats & wallet RPCs
-- ---------------------------------------------------------------------------
select throws_ok($$select * from public.get_agent_listing_stats()$$, '42501', 'forbidden', 'owner cannot call get_agent_listing_stats');
select throws_ok($$select public.request_demo_wallet_top_up(50)$$, '42501', 'forbidden', 'owner cannot call request_demo_wallet_top_up');
select throws_ok($$select public.get_my_wallet_summary()$$, '42501', 'forbidden', 'owner cannot call get_my_wallet_summary');

reset role;
select set_config('request.jwt.claim.sub', 'aa220000-1111-4111-8111-000000000003', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"aa220000-1111-4111-8111-000000000003","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select throws_ok($$select public.request_demo_wallet_top_up(50)$$, '42501', 'forbidden', 'pending agent cannot call request_demo_wallet_top_up');
select throws_ok($$select public.get_my_wallet_summary()$$, '42501', 'forbidden', 'pending agent cannot call get_my_wallet_summary');

-- ---------------------------------------------------------------------------
-- 6. Approved agent 1: counters RLS, stats RPC, wallet summary & top-up RPC
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', 'aa220000-1111-4111-8111-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"aa220000-1111-4111-8111-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select throws_ok(
  $$insert into public.saved_listings (user_id, listing_id)
    values ('aa220000-1111-4111-8111-000000000001', '40000000-0000-4000-8000-000000000003')$$,
  '42501',
  null,
  'agent cannot insert into public.saved_listings (buyer only)'
);

select throws_ok(
  $$update public.listing_counters set views_count = 999 where listing_id = '40000000-0000-4000-8000-000000000001'$$,
  '42501',
  null,
  'agent cannot directly UPDATE public.listing_counters'
);

select throws_ok(
  $$insert into public.listing_counters (listing_id, views_count, saves_count)
    values ('40000000-0000-4000-8000-000000000002', 50, 10)$$,
  '42501',
  null,
  'agent cannot directly INSERT into public.listing_counters'
);

select is(
  (select count(*)::int from public.listing_counters),
  1,
  'agent 1 sees only own listing_counters rows'
);

select is(
  (select count(*)::int from public.get_agent_listing_stats()),
  2,
  'get_agent_listing_stats returns only agent 1 listings (2)'
);

select is(
  (
    select views_count || ':' || saves_count || ':' || leads_count || ':' || billable_leads_count || ':' || unpaid_leads_count
    from public.get_agent_listing_stats()
    where listing_id = '40000000-0000-4000-8000-000000000001'
  ),
  '1:1:1:1:0',
  'get_agent_listing_stats returns accurate views, saves, leads, billable, and unpaid counts'
);

select is(
  public.get_my_wallet_summary(),
  '{"balance":45,"lead_cost":5,"total_credits_added":50,"total_credits_charged":5}'::jsonb,
  'get_my_wallet_summary returns exact balance, lead_cost, added, and charged totals'
);

select throws_ok(
  $$select public.request_demo_wallet_top_up(10)$$,
  '23514',
  'invalid_input',
  'request_demo_wallet_top_up rejects invalid amount (10)'
);

select is(
  public.request_demo_wallet_top_up(25),
  '{"new_balance":70,"amount_added":25}'::jsonb,
  'request_demo_wallet_top_up(25) appends top_up and returns updated balance'
);

select is(
  (select note from public.wallet_entries
   where agent_id = 'aa220000-1111-4111-8111-000000000001'
     and amount = 25
   limit 1),
  'Demo top-up (simulated credits)',
  'top-up ledger entry carries simulated credits demo note'
);

-- ---------------------------------------------------------------------------
-- 7. Agent 2 isolation and Admin visibility on listing_counters
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', 'aa220000-1111-4111-8111-000000000002', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"aa220000-1111-4111-8111-000000000002","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is_empty(
  $$select 1 from public.listing_counters where listing_id = '40000000-0000-4000-8000-000000000001'$$,
  'agent 2 cannot read agent 1 listing_counters'
);

reset role;
select set_config('request.jwt.claim.sub', 'cc220000-4444-4444-8444-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"cc220000-4444-4444-8444-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is(
  (select count(*)::int from public.listing_counters where listing_id = '40000000-0000-4000-8000-000000000001'),
  1,
  'admin can read listing_counters for any listing'
);

select * from finish();

rollback;
