-- Full security check. Run in the Supabase SQL editor. It ends with ERROR "ALL SECURITY CHECKS PASSED":
-- that error is deliberate and undoes all the test data. Any other error names the check that failed.
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); m uuid := gen_random_uuid(); e uuid := gen_random_uuid();
  biz_a uuid; biz_b uuid; n int; sub_a uuid;
  as_user constant text := 'select set_config(''request.jwt.claims'', json_build_object(''sub'', $1, ''role'', ''authenticated'')::text, true)';
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (a, a||'@test.invalid','authenticated','authenticated','{"business_name":"S A","full_name":"A"}'),
    (b, b||'@test.invalid','authenticated','authenticated','{"business_name":"S B","full_name":"B"}'),
    (m, m||'@test.invalid','authenticated','authenticated','{"full_name":"M"}'),
    (e, e||'@test.invalid','authenticated','authenticated','{"full_name":"E"}');
  select business_id into biz_a from members where user_id=a; select business_id into biz_b from members where user_id=b;
  insert into customers(business_id,company_name) values (biz_a,'C');
  -- Pending business: sees nothing, can't change anything, can't upgrade itself
  execute as_user using a; execute 'set local role authenticated';
  select count(*) into n from customers; assert n=0, 'pending must see no data';
  begin insert into customers(business_id,company_name) values (biz_a,'x'); assert false,'pending add'; exception when insufficient_privilege then null; end;
  begin update businesses set plan='business' where id=biz_a; assert false,'self plan'; exception when insufficient_privilege then null; end;
  begin update businesses set billing_status='active' where id=biz_a; assert false,'self billing'; exception when insufficient_privilege then null; end;
  execute 'reset role';
  update businesses set status='active', billing_status='trialing', trial_ends_at=now()+interval '5 days' where id in (biz_a,biz_b);
  insert into members(business_id,user_id,role,full_name) values (biz_a,m,'manager','M'),(biz_a,e,'employee','E');
  insert into employees(business_id,full_name,employment_status,cis_status,utr) values (biz_a,'Sub','subcontractor','registered','1234567890') returning id into sub_a;
  insert into transactions(business_id,direction,amount,category) values (biz_a,'in',10,'x');
  -- Business B can't see, change or link to business A
  execute as_user using b; execute 'set local role authenticated';
  select count(*) into n from customers where business_id=biz_a; assert n=0,'B reads A';
  select count(*) into n from transactions where business_id=biz_a; assert n=0,'B reads A money';
  begin insert into customers(business_id,company_name) values (biz_a,'x'); assert false,'B writes A'; exception when insufficient_privilege then null; end;
  begin insert into transactions(business_id,direction,amount,category,employee_id,cis_materials,cis_deduction) values (biz_b,'out',100,'Subcontractors',sub_a,0,20); assert false,'B links A sub'; exception when foreign_key_violation then null; end;
  -- Manager: no money. Employee: no customers, no money, can't promote themselves.
  execute 'reset role'; execute as_user using m; execute 'set local role authenticated';
  select count(*) into n from transactions; assert n=0,'manager money';
  select count(*) into n from customers; assert n=1,'manager sees customers';
  execute 'reset role'; execute as_user using e; execute 'set local role authenticated';
  select count(*) into n from customers; assert n=0,'employee customers';
  select count(*) into n from transactions; assert n=0,'employee money';
  update members set role='owner' where user_id=e; get diagnostics n=row_count; assert n=0,'employee promote';
  -- Lapsed (trial over): read-only for the owner; role limits still apply
  execute 'reset role'; update businesses set trial_ends_at=now()-interval '1 day' where id=biz_a;
  execute as_user using m; execute 'set local role authenticated';
  select count(*) into n from transactions; assert n=0,'lapsed manager money';
  execute 'reset role'; execute as_user using a; execute 'set local role authenticated';
  select count(*) into n from transactions; assert n=1,'lapsed owner reads money';
  begin insert into transactions(business_id,direction,amount,category) values (biz_a,'in',1,'x'); assert false,'lapsed owner writes'; exception when insufficient_privilege then null; end;
  -- Two-step verification on: password alone sees nothing
  execute 'reset role'; insert into auth.mfa_factors (id,user_id,friendly_name,factor_type,status,created_at,updated_at) values (gen_random_uuid(),a,'t','totp','verified',now(),now());
  execute as_user using a; execute 'set local role authenticated';
  select count(*) into n from customers; assert n=0,'2FA without code';
  -- Logged out: nothing
  execute 'reset role'; perform set_config('request.jwt.claims','',true); execute 'set local role anon';
  select count(*) into n from businesses; assert n=0,'anon';
  raise exception 'ALL SECURITY CHECKS PASSED';
end $$;
