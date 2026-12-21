-- pgTAP tests for T1.1: profiles, agencies, agent_profiles, RLS, role guards,
-- helper functions, and submit_agent_application RPC.
-- Run with: supabase test db

begin;

select plan(23);

-- ---------------------------------------------------------------------------
-- 1. RLS is enabled on all three tables (I1)
-- ---------------------------------------------------------------------------
select ok(
  (select c.relrowsecurity from pg_catalog.pg_class c
   join pg_catalog.pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'profiles'),
  'RLS is enabled on public.profiles'
);

select ok(
  (select c.relrowsecurity from pg_catalog.pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'agencies'),
  'RLS is enabled on public.agencies'
);

select ok(
  (select c.relrowsecurity from pg_catalog.pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'agent_profiles'),
  'RLS is enabled on public.agent_profiles'
);

-- ---------------------------------------------------------------------------
-- Seed fictional test users in auth.users (runs as migration/test owner)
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
    '11111111-1111-4111-8111-111111111111',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'buyer-a@demo.monument.invalid',
    '',
    null,
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"role":"admin","display_name":"Malicious Signup"}'::jsonb,
    now(),
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'admin-b@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Demo Admin"}'::jsonb,
    now(),
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333333',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'buyer-c@demo.monument.invalid',
    '',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Reapplying Buyer"}'::jsonb,
    now(),
    now()
  );

-- ---------------------------------------------------------------------------
-- 2. Signup trigger always assigns buyer role (I4)
-- ---------------------------------------------------------------------------
select is(
  (select p.role from public.profiles p where p.id = '11111111-1111-4111-8111-111111111111'),
  'buyer',
  'handle_new_user ignores raw_user_meta_data.role and forces buyer'
);

select is(
  (select p.display_name from public.profiles p where p.id = '11111111-1111-4111-8111-111111111111'),
  'Malicious Signup',
  'handle_new_user copies display_name from raw_user_meta_data'
);

-- Bootstrap user B as admin using DB owner privileges (simulates manual SQL)
update public.profiles
set role = 'admin'
where id = '22222222-2222-4222-8222-222222222222';

-- ---------------------------------------------------------------------------
-- 3. Authenticated non-admin (buyer A) permissions and self-role protection
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select throws_ok(
  $$update public.profiles set role = 'admin' where id = '11111111-1111-4111-8111-111111111111'$$,
  '42501',
  null,
  'authenticated user cannot update own profiles.role'
);

select lives_ok(
  $$update public.profiles set display_name = 'Aarav Mehta' where id = '11111111-1111-4111-8111-111111111111'$$,
  'authenticated user can update own display_name'
);

select is(
  (select p.display_name from public.profiles p where p.id = '11111111-1111-4111-8111-111111111111'),
  'Aarav Mehta',
  'updated display_name is visible to owner'
);

select is_empty(
  $$select 1 from public.profiles where id = '22222222-2222-4222-8222-222222222222'$$,
  'non-admin cannot read another user profile'
);

select is(
  public.is_email_verified(),
  false,
  'is_email_verified returns false for unconfirmed email'
);

-- Submit agent application as buyer A
select is(
  (public.submit_agent_application('Malabar Estates Demo', 'Mumbai', 'A51900000001') ->> 'status'),
  'pending',
  'buyer submit_agent_application creates pending application'
);

select is(
  (select p.role from public.profiles p where p.id = '11111111-1111-4111-8111-111111111111'),
  'buyer',
  'submit_agent_application does not promote caller to agent'
);

select throws_ok(
  $$select public.submit_agent_application('Malabar Estates Demo', 'Mumbai', null)$$,
  '23505',
  'conflict',
  'duplicate pending agent application raises conflict'
);

select throws_ok(
  $$select public.submit_agent_application('Bad City Estates', 'Jaipur', null)$$,
  '23514',
  'invalid_input',
  'unsupported city raises invalid_input'
);

-- ---------------------------------------------------------------------------
-- 4. Admin read access & verified email helper
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}'::text,
  true
);
set local role authenticated;

select is(
  (select count(*)::int from public.profiles where id in (
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '33333333-3333-4333-8333-333333333333'
  )),
  3,
  'admin can read all profiles'
);

select is(
  public.is_email_verified(),
  true,
  'is_email_verified returns true for confirmed email'
);

-- ---------------------------------------------------------------------------
-- 5. Rejected application can be resubmitted cleanly
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}'::text,
  true
);
set local role authenticated;
do $$
begin
  perform public.submit_agent_application('Old Goa Realty', 'Goa', null);
end;
$$;

reset role;
update public.agent_profiles
set status = 'rejected',
    review_note = 'Incomplete demo details',
    reviewed_by = '22222222-2222-4222-8222-222222222222',
    reviewed_at = now()
where user_id = '33333333-3333-4333-8333-333333333333';

set local role authenticated;
select is(
  (public.submit_agent_application('Assagao Villas Demo', 'Goa', 'GOA-DEMO-01') ->> 'status'),
  'pending',
  'rejected buyer can resubmit application and reset status to pending'
);

-- ---------------------------------------------------------------------------
-- 6. Anonymous role is completely blocked from tables and privileged RPCs (I16)
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}'::text, true);
set local role anon;

select throws_ok(
  $$select * from public.profiles$$,
  '42501',
  null,
  'anon cannot read public.profiles'
);

select throws_ok(
  $$select * from public.agencies$$,
  '42501',
  null,
  'anon cannot read public.agencies'
);

select throws_ok(
  $$select * from public.agent_profiles$$,
  '42501',
  null,
  'anon cannot read public.agent_profiles'
);

select throws_ok(
  $$select public.submit_agent_application('Anon Realty', 'Mumbai', null)$$,
  '42501',
  null,
  'anon cannot execute submit_agent_application'
);

select throws_ok(
  $$select public.is_admin()$$,
  '42501',
  null,
  'anon cannot execute is_admin'
);

select throws_ok(
  $$select public.is_email_verified()$$,
  '42501',
  null,
  'anon cannot execute is_email_verified'
);

select * from finish();

rollback;
