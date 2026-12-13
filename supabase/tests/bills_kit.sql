-- Bills + kit checks. Ends with ERROR "BILLS AND KIT CHECKS PASSED" (deliberate; undoes test data).
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); m uuid := gen_random_uuid(); e uuid := gen_random_uuid();
  biz_a uuid; biz_b uuid; n int; bill uuid; tx uuid; k uuid; d date;
  as_user constant text := 'select set_config(''request.jwt.claims'', json_build_object(''sub'', $1, ''role'', ''authenticated'')::text, true)';
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (a, a||'@test.invalid','authenticated','authenticated','{"business_name":"S A","full_name":"A"}'),
    (b, b||'@test.invalid','authenticated','authenticated','{"business_name":"S B","full_name":"B"}'),
    (m, m||'@test.invalid','authenticated','authenticated','{"full_name":"M"}'),
    (e, e||'@test.invalid','authenticated','authenticated','{"full_name":"E"}');
  select business_id into biz_a from members where user_id=a; select business_id into biz_b from members where user_id=b;
  update businesses set status='active', billing_status='trialing', trial_ends_at=now()+interval '5 days' where id in (biz_a,biz_b);
  insert into members(business_id,user_id,role,full_name) values (biz_a,m,'manager','M'),(biz_a,e,'employee','E');
  -- Owner: bill unpaid -> on tracker, not in finances; paid -> one finance row; unpaid again -> gone
  execute as_user using a; execute 'set local role authenticated';
  insert into bills(business_id,supplier,invoice_number,due_date,amount,category) values (biz_a,'TP','INV9',current_date+3,120,'Materials') returning id into bill;
  select count(*) into n from due_items where href='/received-invoices/'||bill; assert n=1,'bill on tracker';
  select count(*) into n from transactions; assert n=0,'unpaid not in finances';
  update bills set status='paid' where id=bill;
  select count(*) into n from transactions where direction='out' and amount=120 and status='paid' and reference='INV9'; assert n=1,'paid adds finance row';
  select paid_date into d from bills where id=bill; assert d=current_date,'paid date defaults';
  select count(*) into n from due_items where href='/received-invoices/'||bill; assert n=0,'paid off tracker';
  update bills set amount=150 where id=bill;
  select count(*) into n from transactions where amount=150; assert n=1,'finance row follows bill';
  update bills set status='unpaid' where id=bill;
  select count(*) into n from transactions; assert n=0,'unpaid removes finance row';
  update bills set status='paid' where id=bill; delete from bills where id=bill;
  select count(*) into n from transactions; assert n=0,'delete removes finance row';
  insert into bills(business_id,supplier,amount,status) values (biz_a,'Paid now',50,'paid');
  select count(*) into n from transactions; assert n=1,'insert as paid adds row';
  -- Kit: next inspection worked out; retire date on tracker
  insert into kit(business_id,name,last_inspected,retire_by) values (biz_a,'Harness 1','2026-06-10','2030-01-01') returning id into k;
  select next_inspection into d from kit where id=k; assert d='2026-12-10','6 months on';
  update kit set last_inspected='2026-12-01' where id=k; select next_inspection into d from kit where id=k; assert d='2027-06-01','recalc on new inspection';
  update kit set next_inspection='2027-03-01' where id=k; select next_inspection into d from kit where id=k; assert d='2027-03-01','typed date kept';
  select count(*) into n from due_items where href='/kit/'||k; assert n=2,'kit on tracker';
  -- Manager: kit yes, bills no
  execute 'reset role'; execute as_user using m; execute 'set local role authenticated';
  select count(*) into n from kit; assert n=1,'manager sees kit';
  select count(*) into n from bills; assert n=0,'manager no bills';
  begin insert into bills(business_id,supplier,amount) values (biz_a,'x',1); assert false,'manager adds bill'; exception when insufficient_privilege then null; end;
  -- Employee: neither
  execute 'reset role'; execute as_user using e; execute 'set local role authenticated';
  select count(*) into n from kit; assert n=0,'employee kit';
  select count(*) into n from bills; assert n=0,'employee bills';
  -- Other business: nothing, can't write into A
  execute 'reset role'; execute as_user using b; execute 'set local role authenticated';
  select count(*) into n from kit; assert n=0,'B reads kit';
  select count(*) into n from bills; assert n=0,'B reads bills';
  begin insert into kit(business_id,name) values (biz_a,'x'); assert false,'B writes kit'; exception when insufficient_privilege then null; end;
  raise exception 'BILLS AND KIT CHECKS PASSED';
end $$;
