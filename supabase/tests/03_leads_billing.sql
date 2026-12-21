-- pgTAP tests for T1.4: inquiries, owner_requests, leads, wallet_entries (append-only I10),
-- submit_inquiry, submit_owner_request, update_lead_status, list_my_inquiries_with_listing,
-- approve_agent initial demo top-up, and get_admin_overview_totals real lead count.
-- Run with: supabase test db

begin;

select plan(41);

-- ---------------------------------------------------------------------------
-- 1. RLS enabled on all four tables (I1)
-- ---------------------------------------------------------------------------
select ok(
  (select c.relrowsecurity from pg_catalog.pg_class c
   join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'inquiries'),
  'RLS is enabled on public.inquiries'
);

select ok(
  (select c.relrowsecurity from pg_catalog.pg_class c
   join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'owner_requests'),
  'RLS is enabled on public.owner_requests'
);

select ok(
  (select c.relrowsecurity from pg_catalog.pg_class c
   join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'leads'),
  'RLS is enabled on public.leads'
);

select ok(
  (select c.relrowsecurity from pg_catalog.pg_class c
   join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'wallet_entries'),
  'RLS is enabled on public.wallet_entries'
);

-- ---------------------------------------------------------------------------
-- 2. Seed fictional demo users, agencies, approved/pending agents, listings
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
    'aaaaaaaa-1111-4111-8111-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'agent1-mumbai@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Ananya Mehta"}'::jsonb,
    now(),
    now()
  ),
  (
    'aaaaaaaa-1111-4111-8111-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'agent2-mumbai@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Vikram Rao"}'::jsonb,
    now(),
    now()
  ),
  (
    'aaaaaaaa-1111-4111-8111-000000000003',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'agent3-delhi@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Siddharth Malhotra"}'::jsonb,
    now(),
    now()
  ),
  (
    'aaaaaaaa-1111-4111-8111-000000000004',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'agent4-pending@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Pending Mumbai Agent"}'::jsonb,
    now(),
    now()
  ),
  (
    'bbbbbbbb-2222-4222-8222-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'buyer-verified@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Priya Sharma"}'::jsonb,
    now(),
    now()
  ),
  (
    'bbbbbbbb-2222-4222-8222-000000000002',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'buyer-unverified@demo.monument.invalid',
    '',
    null,
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Unverified Buyer"}'::jsonb,
    now(),
    now()
  ),
  (
    'dddddddd-3333-4333-8333-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'owner@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Arjun Desai"}'::jsonb,
    now(),
    now()
  ),
  (
    'cccccccc-4444-4444-8444-000000000001',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'admin@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Monument Admin"}'::jsonb,
    now(),
    now()
  );

-- Bootstrap admin and owner roles via DB owner privileges
update public.profiles set role = 'admin' where id = 'cccccccc-4444-4444-8444-000000000001';
update public.profiles set role = 'owner' where id = 'dddddddd-3333-4333-8333-000000000001';

-- Agencies and agent profiles (pending initially)
insert into public.agencies (id, name, city, rera_number) values
  ('e0000000-0000-4000-8000-000000000001', 'Malabar Heritage Realty', 'Mumbai', 'A51900000001'),
  ('e0000000-0000-4000-8000-000000000002', 'Worli Private Estates', 'Mumbai', 'A51900000002'),
  ('e0000000-0000-4000-8000-000000000003', 'Lutyens Advisory', 'Delhi NCR', 'DLRERA2024001'),
  ('e0000000-0000-4000-8000-000000000004', 'Bandra Crest Pending', 'Mumbai', null);

insert into public.agent_profiles (id, user_id, agency_id, status) values
  ('f0000000-0000-4000-8000-000000000001', 'aaaaaaaa-1111-4111-8111-000000000001', 'e0000000-0000-4000-8000-000000000001', 'pending'),
  ('f0000000-0000-4000-8000-000000000002', 'aaaaaaaa-1111-4111-8111-000000000002', 'e0000000-0000-4000-8000-000000000002', 'pending'),
  ('f0000000-0000-4000-8000-000000000003', 'aaaaaaaa-1111-4111-8111-000000000003', 'e0000000-0000-4000-8000-000000000003', 'pending'),
  ('f0000000-0000-4000-8000-000000000004', 'aaaaaaaa-1111-4111-8111-000000000004', 'e0000000-0000-4000-8000-000000000004', 'pending');

-- ---------------------------------------------------------------------------
-- 3. Single-source CHECK constraint on public.leads
-- ---------------------------------------------------------------------------
select throws_ok(
  $$insert into public.leads (
      kind, inquiry_id, owner_request_id, agent_id, sender_id, message,
      is_email_verified, is_billable, billing_status
    ) values (
      'inquiry', null, null,
      'aaaaaaaa-1111-4111-8111-000000000001',
      'bbbbbbbb-2222-4222-8222-000000000001',
      'Missing source row test',
      true, true, 'unpaid'
    )$$,
  '23514',
  null,
  'leads single-source check rejects inquiry row without inquiry_id'
);

-- Create dummy listings first (as DB owner) to satisfy FKs for subsequent tests
insert into public.listings (
  id, agent_id, title, description, city, locality, property_type,
  price_rupees, price_hidden, area_sqft, bedrooms, bathrooms, status
) values
  (
    '30000000-0000-4000-8000-000000000001',
    'aaaaaaaa-1111-4111-8111-000000000001',
    'Malabar Hill Penthouse',
    'Sea-facing triplex residence.',
    'Mumbai',
    'Malabar Hill',
    'Penthouse',
    420000000,
    false,
    6500,
    5,
    6,
    'draft'
  ),
  (
    '30000000-0000-4000-8000-000000000002',
    'aaaaaaaa-1111-4111-8111-000000000002',
    'Worli Sea Duplex',
    'Corner residence with private lift.',
    'Mumbai',
    'Worli',
    'Apartment',
    210000000,
    false,
    4300,
    4,
    5,
    'draft'
  );

insert into public.listing_photos (listing_id, agent_id, storage_path, thumb_path, position) values
  ('30000000-0000-4000-8000-000000000001', 'aaaaaaaa-1111-4111-8111-000000000001', 'lead-test/l1/1.jpg', 'lead-test/l1/1t.jpg', 0),
  ('30000000-0000-4000-8000-000000000001', 'aaaaaaaa-1111-4111-8111-000000000001', 'lead-test/l1/2.jpg', 'lead-test/l1/2t.jpg', 1),
  ('30000000-0000-4000-8000-000000000002', 'aaaaaaaa-1111-4111-8111-000000000002', 'lead-test/l2/1.jpg', 'lead-test/l2/1t.jpg', 0),
  ('30000000-0000-4000-8000-000000000002', 'aaaaaaaa-1111-4111-8111-000000000002', 'lead-test/l2/2.jpg', 'lead-test/l2/2t.jpg', 1);

select throws_ok(
  $$insert into public.leads (
      kind, inquiry_id, owner_request_id, agent_id, sender_id, message,
      is_email_verified, is_billable, billing_status
    ) values (
      'inquiry',
      '00000000-0000-4000-8000-000000000099',
      '00000000-0000-4000-8000-000000000098',
      'aaaaaaaa-1111-4111-8111-000000000001',
      'bbbbbbbb-2222-4222-8222-000000000001',
      'Both sources present test',
      true, true, 'unpaid'
    )$$,
  '23514',
  null,
  'leads single-source check rejects row with both inquiry_id and owner_request_id'
);

-- ---------------------------------------------------------------------------
-- 4. Anon is blocked on all four tables and all new RPCs (I1, I16)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}'::text, true);
set local role anon;

select throws_ok($$select * from public.inquiries$$, '42501', null, 'anon cannot read public.inquiries');
select throws_ok($$select * from public.owner_requests$$, '42501', null, 'anon cannot read public.owner_requests');
select throws_ok($$select * from public.leads$$, '42501', null, 'anon cannot read public.leads');
select throws_ok($$select * from public.wallet_entries$$, '42501', null, 'anon cannot read public.wallet_entries');

select throws_ok(
  $$select public.submit_inquiry('30000000-0000-4000-8000-000000000001', 'Interested in viewing this penthouse.')$$,
  '42501',
  null,
  'anon cannot call submit_inquiry'
);

select throws_ok(
  $$select public.submit_owner_request('Mumbai', 'Bandra West', 'Villa', 5000, 4, 5, 'Selling a private sea-facing villa.', 250000000)$$,
  '42501',
  null,
  'anon cannot call submit_owner_request'
);

select throws_ok(
  $$select public.update_lead_status('00000000-0000-4000-8000-000000000001', 'contacted')$$,
  '42501',
  null,
  'anon cannot call update_lead_status'
);

select throws_ok(
  $$select * from public.list_my_inquiries_with_listing()$$,
  '42501',
  null,
  'anon cannot call list_my_inquiries_with_listing'
);

-- ---------------------------------------------------------------------------
-- 5. Admin approves agents 1, 2 (Mumbai) and 3 (Delhi NCR), leaves 4 pending
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', 'cccccccc-4444-4444-8444-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"cccccccc-4444-4444-8444-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select public.approve_agent('f0000000-0000-4000-8000-000000000001', 'Approved Mumbai 1');
select public.approve_agent('f0000000-0000-4000-8000-000000000002', 'Approved Mumbai 2');
select public.approve_agent('f0000000-0000-4000-8000-000000000003', 'Approved Delhi');

select is(
  (select coalesce(sum(we.amount), 0)::int from public.wallet_entries we where we.agent_id = 'aaaaaaaa-1111-4111-8111-000000000001'),
  50,
  'approve_agent grants initial +50 simulated credits to agent 1'
);

-- Re-approving must NOT grant a second +50 top-up
select public.approve_agent('f0000000-0000-4000-8000-000000000001', 'Re-approved idempotency check');

select is(
  (select coalesce(sum(we.amount), 0)::int from public.wallet_entries we where we.agent_id = 'aaaaaaaa-1111-4111-8111-000000000001'),
  50,
  're-running approve_agent does not double-credit wallet'
);

-- Publish both listings (now that agents 1 and 2 are approved and have 2 photos)
select public.review_listing('30000000-0000-4000-8000-000000000001', 'published', 'Live');
select public.review_listing('30000000-0000-4000-8000-000000000002', 'published', 'Live');

-- Lower Agent 2 wallet balance to 3 via DB owner adjustment entry (simulates short wallet < 5)
reset role;
insert into public.wallet_entries (agent_id, entry_type, amount, note)
values ('aaaaaaaa-1111-4111-8111-000000000002', 'adjustment', -47, 'Test short wallet adjustment');

-- ---------------------------------------------------------------------------
-- 6. Verified buyer inquiry -> charged -5 (balance 45), duplicate -> 0 charged
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', 'bbbbbbbb-2222-4222-8222-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bbbbbbbb-2222-4222-8222-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is(
  (
    select array_agg(k order by k)
    from pg_catalog.jsonb_object_keys(
      (
        select pg_catalog.set_config('test.first_inquiry_res', r::text, true)::jsonb
        from (
          select public.submit_inquiry(
            '30000000-0000-4000-8000-000000000001',
            'Would love to schedule a private viewing next week.'
          ) as r
        ) s
      )
    ) as k
  ),
  array['inquiry_id', 'is_duplicate', 'is_email_verified'],
  'submit_inquiry returns only inquiry_id, is_duplicate, is_email_verified (no agent/wallet leak)'
);

-- Admin checks first lead & wallet
reset role;
select set_config('request.jwt.claim.sub', 'cccccccc-4444-4444-8444-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"cccccccc-4444-4444-8444-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is(
  (select l.kind || ':' || l.is_billable::text || ':' || l.billing_status || ':' || l.credits_charged::text
   from public.leads l
   where l.inquiry_id = (pg_catalog.current_setting('test.first_inquiry_res')::jsonb ->> 'inquiry_id')::uuid),
  'inquiry:true:charged:5',
  'verified inquiry creates charged billable inquiry lead (5 credits)'
);

select is(
  (select coalesce(sum(we.amount), 0)::int from public.wallet_entries we where we.agent_id = 'aaaaaaaa-1111-4111-8111-000000000001'),
  45,
  'agent 1 wallet balance is 45 after first verified inquiry'
);

-- Duplicate inquiry within 7 days
reset role;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-2222-4222-8222-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bbbbbbbb-2222-4222-8222-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is(
  (
    (
      select pg_catalog.set_config('test.dup_inquiry_res', r::text, true)::jsonb
      from (
        select public.submit_inquiry(
          '30000000-0000-4000-8000-000000000001',
          'Following up again about viewing times.'
        ) as r
      ) s
    ) ->> 'is_duplicate'
  )::boolean,
  true,
  'second inquiry within 7 days is flagged is_duplicate = true'
);

reset role;
select is(
  (select l.is_duplicate::text || ':' || l.is_billable::text || ':' || l.billing_status || ':' || l.credits_charged::text
   from public.leads l
   where l.inquiry_id = (pg_catalog.current_setting('test.dup_inquiry_res')::jsonb ->> 'inquiry_id')::uuid),
  'true:false:duplicate:0',
  'duplicate inquiry is delivered flagged duplicate with 0 credits charged'
);

select is(
  (select coalesce(sum(we.amount), 0)::int from public.wallet_entries we where we.agent_id = 'aaaaaaaa-1111-4111-8111-000000000001'),
  45,
  'agent 1 wallet balance stays 45 after duplicate inquiry'
);

-- ---------------------------------------------------------------------------
-- 7. Unverified buyer inquiry -> delivered flagged unverified, 0 charged
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', 'bbbbbbbb-2222-4222-8222-000000000002', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bbbbbbbb-2222-4222-8222-000000000002","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is(
  (public.submit_inquiry(
    '30000000-0000-4000-8000-000000000001',
    'Can you share floor plans for this property?'
  ) ->> 'is_email_verified')::boolean,
  false,
  'unverified buyer inquiry returns is_email_verified = false'
);

reset role;
select is(
  (select l.is_email_verified::text || ':' || l.is_billable::text || ':' || l.billing_status || ':' || l.credits_charged::text
   from public.leads l
   where l.sender_id = 'bbbbbbbb-2222-4222-8222-000000000002'
   limit 1),
  'false:false:unverified:0',
  'unverified inquiry is delivered flagged unverified with 0 credits charged'
);

select is(
  (select coalesce(sum(we.amount), 0)::int from public.wallet_entries we where we.agent_id = 'aaaaaaaa-1111-4111-8111-000000000001'),
  45,
  'agent 1 wallet balance stays 45 after unverified inquiry'
);

-- Buyer reads own inquiries only; cannot read leads or wallet_entries
select set_config('request.jwt.claim.sub', 'bbbbbbbb-2222-4222-8222-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bbbbbbbb-2222-4222-8222-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is(
  (select count(*)::int from public.list_my_inquiries_with_listing()),
  2,
  'list_my_inquiries_with_listing returns only the signed-in buyer rows'
);

select is_empty(
  $$select 1 from public.leads union all select 1 from public.wallet_entries$$,
  'buyer cannot read leads or wallet_entries'
);

-- ---------------------------------------------------------------------------
-- 8. Short wallet (< 5 credits) -> delivered flagged unpaid, balance never negative
-- ---------------------------------------------------------------------------
select public.submit_inquiry(
  '30000000-0000-4000-8000-000000000002',
  'Interested in the Worli corner duplex residence.'
);

reset role;
select is(
  (select l.is_billable::text || ':' || l.billing_status || ':' || l.credits_charged::text
   from public.leads l
   where l.agent_id = 'aaaaaaaa-1111-4111-8111-000000000002'
   order by l.created_at desc limit 1),
  'true:unpaid:0',
  'short-wallet verified inquiry delivers flagged unpaid with 0 charged'
);

select is(
  (select coalesce(sum(we.amount), 0)::int from public.wallet_entries we where we.agent_id = 'aaaaaaaa-1111-4111-8111-000000000002'),
  3,
  'short-wallet balance remains 3 and never goes negative'
);

-- ---------------------------------------------------------------------------
-- 9. Owner requests & Vendor Lead city routing
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', 'bbbbbbbb-2222-4222-8222-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"bbbbbbbb-2222-4222-8222-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select throws_ok(
  $$select public.submit_owner_request('Mumbai', 'Bandra West', 'Villa', 4500, 4, 5, 'Buyer trying to submit owner request.', 200000000)$$,
  '42501',
  'forbidden',
  'non-owner cannot call submit_owner_request'
);

reset role;
select set_config('request.jwt.claim.sub', 'dddddddd-3333-4333-8333-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"dddddddd-3333-4333-8333-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is(
  (
    select pg_catalog.jsonb_build_object(
      'keys', (select array_agg(k order by k) from pg_catalog.jsonb_object_keys(res) as k),
      'matched', (res ->> 'matched_agents_count')::int,
      'verified', (res ->> 'owner_email_verified')::boolean
    )
    from (
      select public.submit_owner_request(
        'Mumbai',
        'Pali Hill',
        'Bungalow',
        5800,
        5,
        6,
        'Quiet heritage bungalow with private courtyard garden.',
        320000000
      ) as res
    ) s
  ),
  '{"keys":["matched_agents_count","owner_email_verified","request_id"],"matched":2,"verified":true}'::jsonb,
  'submit_owner_request matches only approved agents in Mumbai and leaks no agent info'
);

reset role;
select is(
  (
    select array_agg(l.agent_id::text order by l.agent_id::text)
    from public.leads l
    where l.kind = 'vendor'
  ),
  array[
    'aaaaaaaa-1111-4111-8111-000000000001',
    'aaaaaaaa-1111-4111-8111-000000000002'
  ],
  'vendor leads routed only to approved Mumbai agents (not Delhi or pending Mumbai)'
);

select is(
  (select coalesce(sum(we.amount), 0)::int from public.wallet_entries we where we.agent_id = 'aaaaaaaa-1111-4111-8111-000000000001'),
  40,
  'agent 1 wallet charged -5 for Mumbai vendor lead (45 -> 40)'
);

select pg_catalog.set_config(
  'test.agent1_lead_id',
  (select id::text from public.leads where agent_id = 'aaaaaaaa-1111-4111-8111-000000000001' limit 1),
  true
);

-- ---------------------------------------------------------------------------
-- 10. update_lead_status ownership & wallet append-only enforcement (I10)
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', 'aaaaaaaa-1111-4111-8111-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-1111-4111-8111-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select lives_ok(
  $$select public.update_lead_status(
    pg_catalog.current_setting('test.agent1_lead_id')::uuid,
    'contacted'
  )$$,
  'agent 1 can update status on own lead'
);

select throws_ok(
  $$update public.wallet_entries set amount = 999 where agent_id = 'aaaaaaaa-1111-4111-8111-000000000001'$$,
  '42501',
  null,
  'authenticated cannot UPDATE public.wallet_entries (I10)'
);

select throws_ok(
  $$delete from public.wallet_entries where agent_id = 'aaaaaaaa-1111-4111-8111-000000000001'$$,
  '42501',
  null,
  'authenticated cannot DELETE public.wallet_entries (I10)'
);

reset role;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-1111-4111-8111-000000000002', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"aaaaaaaa-1111-4111-8111-000000000002","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select throws_ok(
  $$select public.update_lead_status(
    pg_catalog.current_setting('test.agent1_lead_id')::uuid,
    'archived'
  )$$,
  'P0002',
  'not_found',
  'agent 2 cannot update status on agent 1 lead'
);

-- Even as DB owner, trigger prevents UPDATE/DELETE on wallet_entries (I10)
reset role;
select throws_ok(
  $$update public.wallet_entries set amount = 999 where agent_id = 'aaaaaaaa-1111-4111-8111-000000000001'$$,
  '42501',
  'wallet_append_only',
  'trigger blocks UPDATE on public.wallet_entries even for DB owner (I10)'
);

select throws_ok(
  $$delete from public.wallet_entries where agent_id = 'aaaaaaaa-1111-4111-8111-000000000001'$$,
  '42501',
  'wallet_append_only',
  'trigger blocks DELETE on public.wallet_entries even for DB owner (I10)'
);

-- ---------------------------------------------------------------------------
-- 11. Admin overview totals & admin lead visibility
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', 'cccccccc-4444-4444-8444-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"cccccccc-4444-4444-8444-000000000001","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is(
  (public.get_admin_overview_totals() ->> 'total_leads')::int,
  6,
  'get_admin_overview_totals returns real total_leads count (6)'
);

select is(
  (select count(*)::int from public.leads),
  6,
  'admin can read all 6 leads across agents'
);

select * from finish();

rollback;
