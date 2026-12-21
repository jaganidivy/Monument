-- pgTAP tests for T1.3: price-masking and anti-binary-search invariants (I11)
-- on public.listings_public under anon and authenticated buyer roles.
-- Run with: supabase test db

begin;

select plan(17);

-- ---------------------------------------------------------------------------
-- 1. Seed fictional demo users (runs as migration/test owner)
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
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'search-agent@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Ananya Mehta"}'::jsonb,
    now(),
    now()
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb22',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'search-buyer@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Kabir Shah"}'::jsonb,
    now(),
    now()
  ),
  (
    'cccccccc-cccc-4ccc-8ccc-cccccccccc33',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'search-admin@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Search Admin"}'::jsonb,
    now(),
    now()
  );

update public.profiles
set role = 'admin'
where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccc33';

-- Agent submits application and admin approves it
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select public.submit_agent_application('Colaba Fine Homes Demo', 'Mumbai', 'A51900000123');

reset role;
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-4ccc-8ccc-cccccccccc33', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"cccccccc-cccc-4ccc-8ccc-cccccccccc33","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select public.approve_agent(
  (select id from public.agent_profiles where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11'),
  'Approved for search price mask test'
);

-- Agent creates 3 listings: hidden price (35 Cr) sits between visible 18 Cr and 50 Cr
reset role;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11","role":"authenticated"}'::text,
  true
);
set local role authenticated;

insert into public.listings (
  id, agent_id, title, description, city, locality, property_type,
  price_rupees, price_hidden, area_sqft, bedrooms, bathrooms
) values
  (
    '30000000-0000-4000-8000-000000000001',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11',
    'Private Malabar Penthouse',
    'Hidden-price listing for I11 testing.',
    'Mumbai',
    'Malabar Hill',
    'Penthouse',
    350000000,
    true,
    6200,
    5,
    6
  ),
  (
    '30000000-0000-4000-8000-000000000002',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11',
    'Worli Sea Duplex',
    'Visible-price listing below the hidden listing.',
    'Mumbai',
    'Worli',
    'Apartment',
    180000000,
    false,
    4000,
    4,
    5
  ),
  (
    '30000000-0000-4000-8000-000000000003',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11',
    'Pali Hill Heritage Villa',
    'Visible-price listing above the hidden listing.',
    'Mumbai',
    'Bandra West',
    'Villa',
    500000000,
    false,
    7800,
    6,
    7
  );

insert into public.listing_photos (listing_id, agent_id, storage_path, thumb_path, position) values
  ('30000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11', 'search-test/1/p1.jpg', 'search-test/1/p1_t.jpg', 0),
  ('30000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11', 'search-test/1/p2.jpg', 'search-test/1/p2_t.jpg', 1),
  ('30000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11', 'search-test/2/p1.jpg', 'search-test/2/p1_t.jpg', 0),
  ('30000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11', 'search-test/2/p2.jpg', 'search-test/2/p2_t.jpg', 1),
  ('30000000-0000-4000-8000-000000000003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11', 'search-test/3/p1.jpg', 'search-test/3/p1_t.jpg', 0),
  ('30000000-0000-4000-8000-000000000003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa11', 'search-test/3/p2.jpg', 'search-test/3/p2_t.jpg', 1);

update public.listings
set status = 'pending_review'
where id in (
  '30000000-0000-4000-8000-000000000001',
  '30000000-0000-4000-8000-000000000002',
  '30000000-0000-4000-8000-000000000003'
);

reset role;
select set_config('request.jwt.claim.sub', 'cccccccc-cccc-4ccc-8ccc-cccccccccc33', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"cccccccc-cccc-4ccc-8ccc-cccccccccc33","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select public.review_listing('30000000-0000-4000-8000-000000000001', 'published', 'OK');
select public.review_listing('30000000-0000-4000-8000-000000000002', 'published', 'OK');
select public.review_listing('30000000-0000-4000-8000-000000000003', 'published', 'OK');

-- ---------------------------------------------------------------------------
-- 2. Verify under anon role (I11)
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}'::text, true);
set local role anon;

select is(
  (select count(*)::int from public.listings_public where id in (
    '30000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000003'
  )),
  3,
  'anon sees all 3 published listings in unfiltered listings_public'
);

select is(
  (select lp.price_rupees from public.listings_public lp where lp.id = '30000000-0000-4000-8000-000000000001'),
  null::bigint,
  'anon gets NULL price_rupees for price_hidden = true listing (I11)'
);

select is(
  (select lp.price_hidden from public.listings_public lp where lp.id = '30000000-0000-4000-8000-000000000001'),
  true,
  'anon sees price_hidden = true flag on masked listing'
);

select is_empty(
  $$select lp.id from public.listings_public lp
    where lp.id = '30000000-0000-4000-8000-000000000001'
      and lp.price_rupees = 350000000$$,
  'anon exact-price match cannot detect hidden listing price (I11)'
);

select is_empty(
  $$select lp.id from public.listings_public lp
    where lp.price_rupees >= 300000000 and lp.price_rupees <= 400000000
      and lp.id in (
        '30000000-0000-4000-8000-000000000001',
        '30000000-0000-4000-8000-000000000002',
        '30000000-0000-4000-8000-000000000003'
      )$$,
  'anon narrow range filter bracketing true price returns empty (no binary-search leak)'
);

select results_eq(
  $$select lp.id from public.listings_public lp
    where not lp.price_hidden
      and lp.price_rupees is not null
      and lp.price_rupees >= 100000000
      and lp.price_rupees <= 600000000
      and lp.id in (
        '30000000-0000-4000-8000-000000000001',
        '30000000-0000-4000-8000-000000000002',
        '30000000-0000-4000-8000-000000000003'
      )
    order by lp.price_rupees asc$$,
  array[
    '30000000-0000-4000-8000-000000000002'::uuid,
    '30000000-0000-4000-8000-000000000003'::uuid
  ],
  'anon wide price range filter excludes price_hidden listing'
);

select is_empty(
  $$select lp.id from public.listings_public lp
    where lp.price_rupees <= 600000000
      and lp.id = '30000000-0000-4000-8000-000000000001'$$,
  'anon max-price-only filter never matches price_hidden listing'
);

select is_empty(
  $$select lp.id from public.listings_public lp
    where lp.price_rupees >= 100000000
      and lp.id = '30000000-0000-4000-8000-000000000001'$$,
  'anon min-price-only filter never matches price_hidden listing'
);

select results_eq(
  $$select lp.id from public.listings_public lp
    where lp.id in (
      '30000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000002',
      '30000000-0000-4000-8000-000000000003'
    )
    order by lp.price_rupees asc nulls last$$,
  array[
    '30000000-0000-4000-8000-000000000002'::uuid,
    '30000000-0000-4000-8000-000000000003'::uuid,
    '30000000-0000-4000-8000-000000000001'::uuid
  ],
  'anon price_asc NULLS LAST sorts hidden-price listing at the end (no rank leak)'
);

select results_eq(
  $$select lp.id from public.listings_public lp
    where lp.id in (
      '30000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000002',
      '30000000-0000-4000-8000-000000000003'
    )
    order by lp.price_rupees desc nulls last$$,
  array[
    '30000000-0000-4000-8000-000000000003'::uuid,
    '30000000-0000-4000-8000-000000000002'::uuid,
    '30000000-0000-4000-8000-000000000001'::uuid
  ],
  'anon price_desc NULLS LAST sorts hidden-price listing at the end (no rank leak)'
);

select throws_ok(
  $$select price_rupees from public.listings where id = '30000000-0000-4000-8000-000000000001'$$,
  '42501',
  null,
  'anon cannot bypass listings_public by reading public.listings directly'
);

-- ---------------------------------------------------------------------------
-- 3. Verify under authenticated buyer role (I11)
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb22', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb22","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is(
  (select lp.price_rupees from public.listings_public lp where lp.id = '30000000-0000-4000-8000-000000000001'),
  null::bigint,
  'authenticated buyer gets NULL price_rupees for price_hidden = true listing (I11)'
);

select is_empty(
  $$select lp.id from public.listings_public lp
    where lp.price_rupees between 300000000 and 400000000
      and lp.id in (
        '30000000-0000-4000-8000-000000000001',
        '30000000-0000-4000-8000-000000000002',
        '30000000-0000-4000-8000-000000000003'
      )$$,
  'authenticated buyer narrow range filter returns empty (no binary-search leak)'
);

select results_eq(
  $$select lp.id from public.listings_public lp
    where not lp.price_hidden
      and lp.price_rupees is not null
      and lp.price_rupees >= 100000000
      and lp.price_rupees <= 600000000
      and lp.id in (
        '30000000-0000-4000-8000-000000000001',
        '30000000-0000-4000-8000-000000000002',
        '30000000-0000-4000-8000-000000000003'
      )
    order by lp.price_rupees asc$$,
  array[
    '30000000-0000-4000-8000-000000000002'::uuid,
    '30000000-0000-4000-8000-000000000003'::uuid
  ],
  'authenticated buyer wide price range filter excludes price_hidden listing'
);

select results_eq(
  $$select lp.id from public.listings_public lp
    where lp.id in (
      '30000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000002',
      '30000000-0000-4000-8000-000000000003'
    )
    order by lp.price_rupees asc nulls last$$,
  array[
    '30000000-0000-4000-8000-000000000002'::uuid,
    '30000000-0000-4000-8000-000000000003'::uuid,
    '30000000-0000-4000-8000-000000000001'::uuid
  ],
  'authenticated buyer price_asc NULLS LAST sorts hidden-price listing last'
);

select results_eq(
  $$select lp.id from public.listings_public lp
    where lp.id in (
      '30000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000002',
      '30000000-0000-4000-8000-000000000003'
    )
    order by lp.price_rupees desc nulls last$$,
  array[
    '30000000-0000-4000-8000-000000000003'::uuid,
    '30000000-0000-4000-8000-000000000002'::uuid,
    '30000000-0000-4000-8000-000000000001'::uuid
  ],
  'authenticated buyer price_desc NULLS LAST sorts hidden-price listing last'
);

select is_empty(
  $$select price_rupees from public.listings where id = '30000000-0000-4000-8000-000000000001'$$,
  'authenticated buyer sees zero rows in public.listings base table'
);

select * from finish();

rollback;
