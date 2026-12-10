-- Phase 3 security test: business separation, roles, staff logins and timesheets.
-- Run in the Supabase SQL editor. Ends with ERROR "ALL PHASE 3 CHECKS PASSED" (the error undoes all test data).
do $$
declare
  o uuid := gen_random_uuid();  -- owner, business A
  m uuid := gen_random_uuid();  -- manager, business A (joins via employee record)
  w uuid := gen_random_uuid();  -- worker (employee role), business A
  x uuid := gen_random_uuid();  -- owner, business B
  biz_a uuid; biz_b uuid; cust_a uuid; cust_b uuid; job_a1 uuid; job_a2 uuid; job_b uuid;
  emp_w uuid; emp_m uuid; n int; ok boolean;
  as_user constant text := 'select set_config(''request.jwt.claims'', json_build_object(''sub'', $1, ''role'', ''authenticated'')::text, true)';
begin
  insert into auth.users (id, email, aud, role, email_confirmed_at, raw_user_meta_data) values
    (o, 'owner-a@test.invalid', 'authenticated', 'authenticated', now(), '{"business_name":"A Ltd","full_name":"Olivia"}'),
    (x, 'owner-b@test.invalid', 'authenticated', 'authenticated', now(), '{"business_name":"B Ltd","full_name":"Xavier"}'),
    (m, 'manager-a@test.invalid', 'authenticated', 'authenticated', now(), '{"full_name":"Mike"}');
  select business_id into biz_a from public.members where user_id = o;
  select business_id into biz_b from public.members where user_id = x;
  update public.businesses set status = 'active' where id in (biz_a, biz_b);

  -- Business B data (made by B's owner)
  execute as_user using x; execute 'set local role authenticated';
  insert into public.customers (business_id, company_name) values (biz_b, 'B Customer') returning id into cust_b;
  insert into public.jobs (business_id, name, customer_id, value) values (biz_b, 'B Job', cust_b, 5000) returning id into job_b;
  insert into public.transactions (business_id, direction, amount, category) values (biz_b, 'in', 999, 'Customer payment');

  -- Business A owner sets things up
  execute 'reset role'; execute as_user using o; execute 'set local role authenticated';
  insert into public.customers (business_id, company_name) values (biz_a, 'A Customer') returning id into cust_a;
  insert into public.jobs (business_id, name, customer_id, value) values (biz_a, 'A Job 1', cust_a, 10000) returning id into job_a1;
  insert into public.jobs (business_id, name, value) values (biz_a, 'A Job 2', 20000) returning id into job_a2;
  insert into public.transactions (business_id, direction, amount, category, job_id) values (biz_a, 'out', 250, 'Materials', job_a1);
  insert into public.employees (business_id, full_name, email, login_role, pay_rate) values (biz_a, 'Mike', 'MANAGER-A@test.invalid', 'manager', 25) returning id into emp_m;
  insert into public.employees (business_id, full_name, email, login_role, pay_rate) values (biz_a, 'Wendy', 'worker-a@test.invalid', 'employee', 15) returning id into emp_w;
  insert into public.job_assignments (business_id, job_id, employee_id) values (biz_a, job_a1, emp_w);

  -- Cross-business links are impossible
  begin
    insert into public.jobs (business_id, name, customer_id) values (biz_a, 'Sneaky', cust_b);
    assert false, 'a job must not link to another business''s customer';
  exception when foreign_key_violation then null; end;
  select count(*) into n from public.customers; assert n = 1, 'A sees only its own customers';
  select count(*) into n from public.transactions; assert n = 1, 'A sees only its own transactions';
  update public.jobs set name = 'hacked' where id = job_b; get diagnostics n = row_count; assert n = 0, 'A must not edit B''s job';
  begin
    insert into public.customers (business_id, company_name) values (biz_b, 'Planted');
    assert false, 'A must not insert into business B';
  exception when insufficient_privilege then null; end;
  begin
    update public.employees set user_id = o where id = emp_w;
    assert false, 'nobody may link logins by hand';
  exception when insufficient_privilege then null; end;

  -- Staff login linking: the manager already had a confirmed account (matched case-insensitively)
  execute 'reset role';
  assert (select role from public.members where business_id = biz_a and user_id = m) = 'manager', 'existing account should be linked as manager';
  -- The worker signs up later and confirms their email
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values (w, 'worker-a@test.invalid', 'authenticated', 'authenticated', '{"full_name":"Wendy"}');
  assert not exists (select 1 from public.members where user_id = w), 'unconfirmed accounts must not be linked';
  update auth.users set email_confirmed_at = now() where id = w;
  assert (select role from public.members where business_id = biz_a and user_id = w) = 'employee', 'confirmed worker should be linked as employee';

  -- Manager: runs jobs and timesheets, but no finances and can't manage employees
  execute as_user using m; execute 'set local role authenticated';
  select count(*) into n from public.jobs; assert n = 2, 'manager sees all A jobs';
  select count(*) into n from public.transactions; assert n = 0, 'manager must not see finances';
  update public.employees set pay_rate = 99 where id = emp_m; get diagnostics n = row_count; assert n = 0, 'manager must not change pay';
  insert into public.customers (business_id, company_name) values (biz_a, 'Added by manager');
  select count(*) into n from public.audit_log; assert n = 0, 'manager must not read the audit log';

  -- Worker: only assigned jobs, own record, own timesheets
  execute 'reset role'; execute as_user using w; execute 'set local role authenticated';
  select count(*) into n from public.jobs; assert n = 0, 'workers never read the jobs table (it holds job values)';
  select count(*) into n from public.my_assigned_jobs; assert n = 1, 'worker sees only the assigned job, saw ' || n;
  select count(*) into n from public.customers; assert n = 0, 'worker must not see customers';
  select count(*) into n from public.transactions; assert n = 0, 'worker must not see finances';
  select count(*) into n from public.employees; assert n = 1, 'worker sees only their own employee record';
  select count(*) into n from public.hires; assert n = 0, 'worker must not see machinery hire';
  insert into public.time_entries (business_id, employee_id, job_id) values (biz_a, emp_w, job_a1);
  begin
    insert into public.time_entries (business_id, employee_id) values (biz_a, emp_w);
    assert false, 'only one active clock-in allowed';
  exception when unique_violation then null; end;
  begin
    insert into public.time_entries (business_id, employee_id) values (biz_a, emp_m);
    assert false, 'worker must not clock in for someone else';
  exception when insufficient_privilege then null; end;
  update public.time_entries set clock_out = clock_in + interval '8 hours', break_minutes = 30, status = 'submitted' where employee_id = emp_w;
  get diagnostics n = row_count; assert n = 1, 'worker should clock out and submit';
  begin
    update public.time_entries set status = 'approved' where employee_id = emp_w;
    assert false, 'worker must not approve own timesheet';
  exception when insufficient_privilege then null; end;

  -- Manager approves; the worker can then no longer change it
  execute 'reset role'; execute as_user using m; execute 'set local role authenticated';
  update public.time_entries set status = 'approved' where employee_id = emp_w; get diagnostics n = row_count; assert n = 1, 'manager approves';
  execute 'reset role'; execute as_user using w; execute 'set local role authenticated';
  update public.time_entries set break_minutes = 0 where employee_id = emp_w; get diagnostics n = row_count;
  assert n = 0, 'approved timesheets are locked for the worker';

  -- Owner removes the worker's login: access goes immediately
  execute 'reset role'; execute as_user using o; execute 'set local role authenticated';
  update public.employees set login_role = null where id = emp_w;
  execute 'reset role';
  assert not exists (select 1 from public.members where business_id = biz_a and user_id = w), 'removing login role removes access';
  execute as_user using w; execute 'set local role authenticated';
  select count(*) into n from public.jobs; assert n = 0, 'removed worker sees nothing';

  -- Business B owner still sees none of A
  execute 'reset role'; execute as_user using x; execute 'set local role authenticated';
  select count(*) into n from public.jobs where business_id = biz_a; assert n = 0, 'B must not see A jobs';
  select count(*) into n from public.employees where business_id = biz_a; assert n = 0, 'B must not see A employees';
  select count(*) into n from public.time_entries; assert n = 0, 'B must not see A timesheets';

  -- Logged-out visitors see nothing
  execute 'reset role'; perform set_config('request.jwt.claims', '', true); execute 'set local role anon';
  select (select count(*) from public.jobs) + (select count(*) from public.customers) + (select count(*) from public.employees)
       + (select count(*) from public.transactions) + (select count(*) from public.time_entries) + (select count(*) from public.hires) into n;
  assert n = 0, 'logged-out visitors must see nothing';

  raise exception 'ALL PHASE 3 CHECKS PASSED';
end $$;
