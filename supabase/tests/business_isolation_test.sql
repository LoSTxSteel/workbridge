-- Security test: businesses can't see or change each other's data, and new businesses stay locked until approved.
-- Creates test users and businesses, runs every check as each user, then rolls everything back.
-- Run it in the Supabase SQL editor. It ends with ERROR "ALL SECURITY CHECKS PASSED" (the error is what undoes the test data).
do $$
declare
  a uuid := gen_random_uuid();   -- owner of business A
  b uuid := gen_random_uuid();   -- owner of business B
  e uuid := gen_random_uuid();   -- employee of business A
  p uuid := gen_random_uuid();   -- Workbridge platform admin
  biz_a uuid; biz_b uuid; n int; s text;
  as_user constant text := 'select set_config(''request.jwt.claims'', json_build_object(''sub'', $1, ''role'', ''authenticated'')::text, true)';
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (a, a || '@test.invalid', 'authenticated', 'authenticated', '{"business_name":"Test Business A","full_name":"Alice"}'),
    (b, b || '@test.invalid', 'authenticated', 'authenticated', '{"business_name":"Test Business B","full_name":"Bob"}'),
    (e, e || '@test.invalid', 'authenticated', 'authenticated', '{"full_name":"Eve"}'),
    (p, p || '@test.invalid', 'authenticated', 'authenticated', '{"full_name":"Platform Admin"}');
  insert into public.platform_admins (user_id) values (p);
  select business_id into biz_a from public.members where user_id = a;
  select business_id into biz_b from public.members where user_id = b;
  assert biz_a is not null and biz_b is not null and biz_a <> biz_b, 'sign-up should create one business per owner';
  assert (select role from public.members where user_id = a) = 'owner', 'sign-up should make the user the owner';
  assert (select status from public.businesses where id = biz_a) = 'pending', 'new businesses must start as pending';
  assert not exists (select 1 from public.members where user_id = e), 'a user with no business name must not get a business';

  -- 1. Owner A while PENDING: can see own business and its status, but can't do anything else.
  execute as_user using a; execute 'set local role authenticated';
  select status::text into s from public.businesses where id = biz_a; assert s = 'pending', 'pending owner should see own status';
  update public.businesses set name = 'Renamed while pending' where id = biz_a; get diagnostics n = row_count; assert n = 0, 'pending business must not be editable';
  begin
    insert into public.members (business_id, user_id, role) values (biz_a, e, 'employee');
    assert false, 'pending business must not add members';
  exception when insufficient_privilege then null; end;
  begin
    update public.businesses set status = 'active' where id = biz_a;
    assert false, 'owners must not approve themselves';
  exception when insufficient_privilege then null; end;
  begin
    perform public.review_business(biz_a, 'active');
    assert false, 'owners must not call the approval tool';
  exception when insufficient_privilege then null; end;
  begin
    perform * from public.businesses_for_review();
    assert false, 'owners must not list businesses for review';
  exception when insufficient_privilege then null; end;

  -- 2. Platform admin approves A (B stays pending).
  execute 'reset role'; execute as_user using p; execute 'set local role authenticated';
  select count(*) into n from public.businesses_for_review(); assert n >= 2, 'platform admin should see businesses to review';
  perform public.review_business(biz_a, 'active');
  select count(*) into n from public.businesses; assert n = 0, 'platform admin must not read business data directly';
  execute 'reset role';
  insert into public.members (business_id, user_id, role, full_name) values (biz_a, e, 'employee', 'Eve');

  -- 3. Owner A once ACTIVE: works normally, but still can't touch B.
  execute as_user using a; execute 'set local role authenticated';
  select count(*) into n from public.businesses; assert n = 1, 'A should see exactly 1 business, saw ' || n;
  select count(*) into n from public.businesses where id = biz_b; assert n = 0, 'A must not see business B';
  select count(*) into n from public.members where business_id = biz_b; assert n = 0, 'A must not see B''s members';
  update public.businesses set name = 'hacked' where id = biz_b; get diagnostics n = row_count; assert n = 0, 'A must not rename B';
  delete from public.members where business_id = biz_b; get diagnostics n = row_count; assert n = 0, 'A must not delete B''s members';
  begin
    insert into public.members (business_id, user_id, role) values (biz_b, a, 'admin');
    assert false, 'A must not add themselves to business B';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.businesses (name) values ('Sneaky Ltd');
    assert false, 'users must not create businesses directly';
  exception when insufficient_privilege then null; end;
  begin
    update public.businesses set plan = 'enterprise' where id = biz_a;
    assert false, 'owners must not change their own plan';
  exception when insufficient_privilege then null; end;
  update public.businesses set name = 'Test Business A2' where id = biz_a; get diagnostics n = row_count; assert n = 1, 'active owner should rename own business';
  select count(*) into n from public.audit_log where business_id = biz_a; assert n >= 1, 'changes should be in A''s audit log';
  select count(*) into n from public.audit_log where business_id = biz_b; assert n = 0, 'A must not see B''s audit log';

  -- 4. Employee E (business A): read-only on business and team.
  execute 'reset role'; execute as_user using e; execute 'set local role authenticated';
  select count(*) into n from public.businesses where id = biz_a; assert n = 1, 'E should see own business';
  update public.businesses set name = 'by employee' where id = biz_a; get diagnostics n = row_count; assert n = 0, 'employees must not rename the business';
  update public.members set role = 'admin' where user_id = e; get diagnostics n = row_count; assert n = 0, 'employees must not promote themselves';
  select count(*) into n from public.audit_log; assert n = 0, 'employees must not read the audit log';

  -- 5. Owner B (still pending) can't see A.
  execute 'reset role'; execute as_user using b; execute 'set local role authenticated';
  select count(*) into n from public.businesses where id = biz_a; assert n = 0, 'B must not see business A';
  select count(*) into n from public.members where business_id = biz_a; assert n = 0, 'B must not see A''s members';

  -- 6. Suspending A locks it again.
  execute 'reset role'; execute as_user using p; execute 'set local role authenticated';
  perform public.review_business(biz_a, 'suspended');
  execute 'reset role'; execute as_user using a; execute 'set local role authenticated';
  update public.businesses set name = 'while suspended' where id = biz_a; get diagnostics n = row_count; assert n = 0, 'suspended business must be locked';

  -- 7. Not logged in at all.
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
  select count(*) into n from public.businesses; assert n = 0, 'logged-out visitors must see nothing';
  select count(*) into n from public.members; assert n = 0, 'logged-out visitors must see no members';
  select count(*) into n from public.platform_admins; assert n = 0, 'nobody may read the platform admin list';

  raise exception 'ALL SECURITY CHECKS PASSED';
end $$;
