-- pgTAP tests for T1.2: listings, listing_photos, storage bucket/policies,
-- listings_public / listing_photos_public views, triggers (I5, I6), and admin RPCs (I16).
-- Run with: supabase test db

begin;

select plan(37);

-- ---------------------------------------------------------------------------
-- 1. RLS enabled & storage bucket present (I1, ADR-010)
-- ---------------------------------------------------------------------------
select ok(
  (select c.relrowsecurity from pg_catalog.pg_class c
   join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'listings'),
  'RLS is enabled on public.listings'
);

select ok(
  (select c.relrowsecurity from pg_catalog.pg_class c
   join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'listing_photos'),
  'RLS is enabled on public.listing_photos'
);

select ok(
  exists (
    select 1 from storage.buckets b
    where b.id = 'listing-photos' and b.public = true
  ),
  'listing-photos storage bucket exists and is public-read'
);

-- ---------------------------------------------------------------------------
-- 2. listings_public exposes NO email or phone columns (I8)
-- ---------------------------------------------------------------------------
select is_empty(
  $$select column_name
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'listings_public'
      and (column_name ilike '%email%' or column_name ilike '%phone%' or column_name ilike '%mobile%')$$,
  'listings_public exposes no email, phone, or mobile columns (I8)'
);

-- ---------------------------------------------------------------------------
-- 3. Seed fictional demo users (runs as migration/test owner)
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
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'agent-a@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Kavita Nair"}'::jsonb,
    now(),
    now()
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'buyer-b@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Rohan Kapoor"}'::jsonb,
    now(),
    now()
  ),
  (
    'cccccccc-cccc-4ccc-8ccc-ccccccccccc3',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'admin-c@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Demo Admin"}'::jsonb,
    now(),
    now()
  );

-- Bootstrap admin via DB owner privileges (simulates manual SQL)
update public.profiles
set role = 'admin'
where id = 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3';

-- Agent A submits an application (starts as buyer)
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select public.submit_agent_application('Malabar Estates Demo', 'Mumbai', 'A51900000099');

-- ---------------------------------------------------------------------------
-- 4. Anon is blocked from base tables and admin RPCs (I1, I16)
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}'::text, true);
set local role anon;

select throws_ok(
  $$select * from public.listings$$,
  '42501',
  null,
  'anon cannot read public.listings base table'
);

select throws_ok(
  $$select * from public.listing_photos$$,
  '42501',
  null,
  'anon cannot read public.listing_photos base table'
);

select throws_ok(
  $$select public.approve_agent('00000000-0000-0000-0000-000000000001')$$,
  '42501',
  null,
  'anon cannot call approve_agent'
);

select throws_ok(
  $$select public.reject_agent('00000000-0000-0000-0000-000000000001')$$,
  '42501',
  null,
  'anon cannot call reject_agent'
);

select throws_ok(
  $$select public.review_listing('00000000-0000-0000-0000-000000000001', 'published', null)$$,
  '42501',
  null,
  'anon cannot call review_listing'
);

select throws_ok(
  $$select public.get_admin_overview_totals()$$,
  '42501',
  null,
  'anon cannot call get_admin_overview_totals'
);

-- ---------------------------------------------------------------------------
-- 5. Buyer cannot insert listings or call admin RPCs
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select throws_ok(
  $$insert into public.listings (agent_id, title, city, locality, property_type, price_rupees, area_sqft)
    values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'Unauthorized Villa', 'Goa', 'Assagao', 'Villa', 90000000, 4200)$$,
  '42501',
  null,
  'buyer cannot insert into public.listings'
);

select throws_ok(
  $$select public.approve_agent((select id from public.agent_profiles limit 1))$$,
  '42501',
  null,
  'non-admin cannot call approve_agent'
);

select throws_ok(
  $$select public.reject_agent((select id from public.agent_profiles limit 1))$$,
  '42501',
  null,
  'non-admin cannot call reject_agent'
);

select throws_ok(
  $$select public.review_listing('00000000-0000-0000-0000-000000000001', 'published', null)$$,
  '42501',
  null,
  'non-admin cannot call review_listing'
);

select throws_ok(
  $$select public.get_admin_overview_totals()$$,
  '42501',
  null,
  'non-admin cannot call get_admin_overview_totals'
);

-- ---------------------------------------------------------------------------
-- 6. Admin approves agent A
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"cccccccc-cccc-4ccc-8ccc-ccccccccccc3","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select lives_ok(
  $$select public.approve_agent(
    (select id from public.agent_profiles where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'),
    'Verified demo agent'
  )$$,
  'admin can approve pending agent application'
);

select is(
  (select p.role from public.profiles p where p.id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'),
  'agent',
  'approve_agent promotes profile role to agent'
);

-- ---------------------------------------------------------------------------
-- 7. Approved agent creates drafts, cannot self-publish, I5 photo rules
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select lives_ok(
  $$insert into public.listings (
      id, agent_id, title, description, city, locality, property_type,
      price_rupees, price_hidden, area_sqft, bedrooms, bathrooms
    ) values (
      '10000000-0000-4000-8000-000000000001',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'Sea-Facing Malabar Penthouse',
      'Private terrace overlooking the bay.',
      'Mumbai',
      'Malabar Hill',
      'Penthouse',
      350000000,
      true,
      6200,
      5,
      6
    )$$,
  'approved agent can create a draft listing with hidden price'
);

select lives_ok(
  $$insert into public.listings (
      id, agent_id, title, description, city, locality, property_type,
      price_rupees, price_hidden, area_sqft, bedrooms, bathrooms
    ) values (
      '10000000-0000-4000-8000-000000000002',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'Worli Sky Residence',
      'Corner duplex with skyline views.',
      'Mumbai',
      'Worli',
      'Apartment',
      180000000,
      false,
      4100,
      4,
      5
    )$$,
  'approved agent can create a second draft listing with visible price'
);

select throws_ok(
  $$update public.listings set status = 'published' where id = '10000000-0000-4000-8000-000000000001'$$,
  '42501',
  null,
  'agent cannot self-publish a listing'
);

select throws_ok(
  $$update public.listings set status = 'pending_review' where id = '10000000-0000-4000-8000-000000000001'$$,
  '23514',
  'min_photos_required',
  'agent cannot submit listing for review with fewer than 2 photos'
);

select throws_ok(
  $$update public.listings set agent_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2' where id = '10000000-0000-4000-8000-000000000001'$$,
  '42501',
  null,
  'changing listing agent_id is blocked (I6)'
);

-- Admin also cannot publish a listing with < 2 photos
reset role;
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"cccccccc-cccc-4ccc-8ccc-ccccccccccc3","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select throws_ok(
  $$select public.review_listing('10000000-0000-4000-8000-000000000001', 'published', 'Too early')$$,
  '23514',
  'min_photos_required',
  'admin cannot publish a listing with fewer than 2 photos (I5)'
);

-- Agent adds 2 photos to each listing and submits for review
reset role;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1","role":"authenticated"}'::text,
  true
);
set local role authenticated;

insert into public.listing_photos (id, listing_id, agent_id, storage_path, thumb_path, position) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1/10000000-0000-4000-8000-000000000001/p1.jpg', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1/10000000-0000-4000-8000-000000000001/p1_thumb.jpg', 0),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1/10000000-0000-4000-8000-000000000001/p2.jpg', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1/10000000-0000-4000-8000-000000000001/p2_thumb.jpg', 1),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1/10000000-0000-4000-8000-000000000002/p1.jpg', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1/10000000-0000-4000-8000-000000000002/p1_thumb.jpg', 0),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1/10000000-0000-4000-8000-000000000002/p2.jpg', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1/10000000-0000-4000-8000-000000000002/p2_thumb.jpg', 1);

select lives_ok(
  $$update public.listings set status = 'pending_review' where id in ('10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002')$$,
  'agent can submit listings with >= 2 photos for review'
);

-- Admin checks totals and publishes both listings
reset role;
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"cccccccc-cccc-4ccc-8ccc-ccccccccccc3","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is(
  (public.get_admin_overview_totals() ->> 'pending_listings')::int,
  2,
  'get_admin_overview_totals counts pending listings'
);

select lives_ok(
  $$select public.review_listing('10000000-0000-4000-8000-000000000001', 'published', 'Approved')$$,
  'admin can publish listing 1 with >= 2 photos'
);

select lives_ok(
  $$select public.review_listing('10000000-0000-4000-8000-000000000002', 'published', 'Approved')$$,
  'admin can publish listing 2 with >= 2 photos'
);

-- ---------------------------------------------------------------------------
-- 8. Published listing edits (ADR-017) & photo deletion guard (I5) & max 8 cap
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select throws_ok(
  $$delete from public.listing_photos where id = '20000000-0000-4000-8000-000000000001'$$,
  '23514',
  'min_photos_required',
  'agent cannot delete photo from published listing if count drops below 2 (I5)'
);

select lives_ok(
  $$update public.listings
    set title = 'Sea-Facing Malabar Penthouse (Updated)',
        description = 'Updated terrace details.'
    where id = '10000000-0000-4000-8000-000000000001'$$,
  'agent can edit published listing without re-approval (ADR-017)'
);

select is(
  (select l.status from public.listings l where l.id = '10000000-0000-4000-8000-000000000001'),
  'published',
  'edited published listing remains published'
);

-- Insert 6 more photos (total 8) then verify 9th is rejected
insert into public.listing_photos (listing_id, agent_id, storage_path, thumb_path, position) values
  ('10000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'a/1/p3.jpg', 'a/1/p3_t.jpg', 2),
  ('10000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'a/1/p4.jpg', 'a/1/p4_t.jpg', 3),
  ('10000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'a/1/p5.jpg', 'a/1/p5_t.jpg', 4),
  ('10000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'a/1/p6.jpg', 'a/1/p6_t.jpg', 5),
  ('10000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'a/1/p7.jpg', 'a/1/p7_t.jpg', 6),
  ('10000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'a/1/p8.jpg', 'a/1/p8_t.jpg', 7);

select throws_ok(
  $$insert into public.listing_photos (listing_id, agent_id, storage_path, thumb_path, position)
    values ('10000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'a/1/p9.jpg', 'a/1/p9_t.jpg', 7)$$,
  '23514',
  'max_photos_exceeded',
  'inserting a 9th photo on a listing raises max_photos_exceeded'
);

-- ---------------------------------------------------------------------------
-- 9. Anon and buyer read via masked public views (I11, I17)
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}'::text, true);
set local role anon;

select is(
  (select lp.price_rupees from public.listings_public lp where lp.id = '10000000-0000-4000-8000-000000000001'),
  null::bigint,
  'anon reads NULL price_rupees when price_hidden = true (I11)'
);

select is(
  (select lp.price_rupees from public.listings_public lp where lp.id = '10000000-0000-4000-8000-000000000002'),
  180000000::bigint,
  'anon reads numeric price_rupees when price_hidden = false'
);

select is(
  (select count(*)::int from public.listing_photos_public where listing_id = '10000000-0000-4000-8000-000000000002'),
  2,
  'anon can read photos of published listing via listing_photos_public'
);

reset role;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is_empty(
  $$select 1 from public.listings$$,
  'buyer cannot read rows from public.listings base table'
);

select is(
  (select lp.price_rupees from public.listings_public lp where lp.id = '10000000-0000-4000-8000-000000000001'),
  null::bigint,
  'buyer reads NULL price_rupees when price_hidden = true (I11)'
);

-- ---------------------------------------------------------------------------
-- 10. Rejecting an agent hides their listings from listings_public (I5)
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"cccccccc-cccc-4ccc-8ccc-ccccccccccc3","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select public.reject_agent(
  (select id from public.agent_profiles where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'),
  'Suspended demo'
);

reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}'::text, true);
set local role anon;

select is_empty(
  $$select 1 from public.listings_public where id = '10000000-0000-4000-8000-000000000001'$$,
  'rejecting agent immediately hides their listings from listings_public (I5)'
);

select * from finish();

rollback;
