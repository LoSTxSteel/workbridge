-- Security test: one business must never see or change another business's data.
-- Creates two businesses and an employee, runs every check as each user, then rolls everything back.
-- Run it in the Supabase SQL editor. It ends with ERROR "ALL SECURITY CHECKS PASSED" (the error is what undoes the test data).
do $$
declare
  a uuid := gen_random_uuid();   -- owner of business A
  b uuid := gen_random_uuid();   -- owner of business B
  e uuid := gen_random_uuid();   -- employee of business A
  biz_a uuid; biz_b uuid; n int;
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (a, a || '@test.invalid', 'authenticated', 'authenticated', '{"business_name":"Test Business A","full_name":"Alice"}'),
    (b, b || '@test.invalid', 'authenticated', 'authenticated', '{"business_name":"Test Business B","full_name":"Bob"}'),
    (e, e || '@test.invalid', 'authenticated', 'authenticated', '{"full_name":"Eve"}');
  select business_id into biz_a from public.members where user_id = a;
  select business_id into biz_b from public.members where user_id = b;
  assert biz_a is not null and biz_b is not null and biz_a <> biz_b, 'sign-up should create one business per owner';
  assert (select role from public.members where user_id = a) = 'owner', 'sign-up should make the user the owner';
  assert not exists (select 1 from public.members where user_id = e), 'a user with no business name must not get a business';
  insert into public.members (business_id, user_id, role, full_name) values (biz_a, e, 'employee', 'Eve');

  -- Act as owner A
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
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
  update public.businesses set name = 'Test Business A2' where id = biz_a; get diagnostics n = row_count; assert n = 1, 'A should be able to rename own business';
  select count(*) into n from public.audit_log where business_id = biz_a; assert n >= 1, 'the rename should be in A''s audit log';
  select count(*) into n from public.audit_log where business_id = biz_b; assert n = 0, 'A must not see B''s audit log';

  -- Act as employee E (business A)
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', e, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.businesses where id = biz_a; assert n = 1, 'E should see own business';
  update public.businesses set name = 'by employee' where id = biz_a; get diagnostics n = row_count; assert n = 0, 'employees must not rename the business';
  update public.members set role = 'admin' where user_id = e; get diagnostics n = row_count; assert n = 0, 'employees must not promote themselves';
  select count(*) into n from public.audit_log; assert n = 0, 'employees must not read the audit log';

  -- Act as owner B
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.businesses where id = biz_a; assert n = 0, 'B must not see business A';
  select count(*) into n from public.members where business_id = biz_a; assert n = 0, 'B must not see A''s members';

  -- Not logged in at all
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  execute 'set local role anon';
  select count(*) into n from public.businesses; assert n = 0, 'logged-out visitors must see nothing';
  select count(*) into n from public.members; assert n = 0, 'logged-out visitors must see no members';

  raise exception 'ALL SECURITY CHECKS PASSED';
end $$;
