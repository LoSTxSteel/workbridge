-- Site diary, health and safety, and sent-invoice checks. Run in the Supabase SQL editor. It ends with ERROR
-- "ALL SAFETY CHECKS PASSED": that error is deliberate and undoes all the test data. Any other error names the check that failed.
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); m uuid := gen_random_uuid(); e uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  biz_a uuid; biz_b uuid; job uuid; emp_e uuid; emp_x uuid; doc uuid; talk uuid; inv uuid; n int; nm text;
  as_user constant text := 'select set_config(''request.jwt.claims'', json_build_object(''sub'', $1, ''role'', ''authenticated'')::text, true)';
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data, email_confirmed_at) values
    (a, a||'@test.invalid','authenticated','authenticated','{"business_name":"HS A","full_name":"A"}',now()),
    (b, b||'@test.invalid','authenticated','authenticated','{"business_name":"HS B","full_name":"B"}',now()),
    (m, m||'@test.invalid','authenticated','authenticated','{"full_name":"M"}',now()),
    (e, e||'@test.invalid','authenticated','authenticated','{"full_name":"E"}',now()),
    (x, x||'@test.invalid','authenticated','authenticated','{"full_name":"X"}',now());
  select business_id into biz_a from members where user_id=a; select business_id into biz_b from members where user_id=b;
  update businesses set status='active', billing_status='trialing', trial_ends_at=now()+interval '5 days' where id in (biz_a,biz_b);
  insert into members(business_id,user_id,role,full_name) values (biz_a,m,'manager','M');
  -- Staff logins are linked by a confirmed email, as in the app (this also makes them members).
  insert into employees(business_id,full_name,email,login_role) values (biz_a,'E',e||'@test.invalid','employee') returning id into emp_e;
  insert into employees(business_id,full_name,email,login_role) values (biz_a,'X',x||'@test.invalid','employee') returning id into emp_x;
  insert into jobs(business_id,name) values (biz_a,'J') returning id into job;
  insert into job_assignments(business_id,job_id,employee_id) values (biz_a,job,emp_e);

  -- Site diary: the team adds, the author can't be faked, others can't see it
  execute as_user using e; execute 'set local role authenticated';
  insert into job_diary(business_id,job_id,note,author_name) values (biz_a,job,'dug trench','Someone Else');
  select author_name into nm from job_diary where job_id=job; assert nm='E','diary author stamped from login';
  execute 'reset role'; execute as_user using x; execute 'set local role authenticated';
  select count(*) into n from job_diary; assert n=0,'not on job: no diary';
  begin insert into job_diary(business_id,job_id,note) values (biz_a,job,'x'); assert false,'not on job: add diary'; exception when insufficient_privilege then null; end;
  execute 'reset role'; execute as_user using b; execute 'set local role authenticated';
  select count(*) into n from job_diary; assert n=0,'other business: no diary';

  -- Accident book: anyone reports, only owners/admins read it all, nobody deletes
  execute 'reset role'; execute as_user using e; execute 'set local role authenticated';
  insert into accidents(business_id,happened_at,injured_name,what_happened) values (biz_a,now(),'E','cut hand');
  select count(*) into n from accidents; assert n=1,'reporter reads own';
  execute 'reset role'; execute as_user using x; execute 'set local role authenticated';
  select count(*) into n from accidents; assert n=0,'other employee: no accidents';
  execute 'reset role'; execute as_user using m; execute 'set local role authenticated';
  select count(*) into n from accidents; assert n=0,'manager: no accident book (health data)';
  execute 'reset role'; execute as_user using b; execute 'set local role authenticated';
  select count(*) into n from accidents; assert n=0,'other business: no accidents';
  begin insert into accidents(business_id,happened_at,injured_name,what_happened) values (biz_a,now(),'x','x'); assert false,'other business reports'; exception when insufficient_privilege then null; end;
  execute 'reset role'; execute as_user using a; execute 'set local role authenticated';
  select count(*) into n from accidents; assert n=1,'owner reads book';
  select reporter_name into nm from accidents; assert nm='E','reporter stamped from login';
  delete from accidents; get diagnostics n=row_count; assert n=0,'owner cannot delete accidents';

  -- RAMS: managers write, the team reads and signs for themselves, a change means signing again
  execute 'reset role'; execute as_user using m; execute 'set local role authenticated';
  insert into safety_docs(business_id,job_id,kind,title,sections) values (biz_a,job,'rams','R','[{"heading":"h","text":"t"}]') returning id into doc;
  execute 'reset role'; execute as_user using e; execute 'set local role authenticated';
  select count(*) into n from safety_docs; assert n=1,'team reads RAMS';
  begin update safety_docs set title='hacked'; get diagnostics n=row_count; assert n=0,'team edits RAMS'; end;
  begin insert into safety_signoffs(business_id,job_id,safety_doc_id,version,employee_id,signed_name) values (biz_a,job,doc,1,emp_x,'Xa X'); assert false,'sign for someone else'; exception when insufficient_privilege then null; end;
  insert into safety_signoffs(business_id,job_id,safety_doc_id,version,employee_id,signed_name) values (biz_a,job,doc,1,emp_e,'Ed E');
  execute 'reset role'; execute as_user using x; execute 'set local role authenticated';
  select count(*) into n from safety_docs; assert n=0,'not on job: no RAMS';
  execute 'reset role'; execute as_user using m; execute 'set local role authenticated';
  update safety_docs set sections='[{"heading":"h","text":"changed"}]' where id=doc;
  select version into n from safety_docs where id=doc; assert n=2,'a change bumps the version';
  execute 'reset role'; execute as_user using e; execute 'set local role authenticated';
  begin insert into safety_signoffs(business_id,job_id,safety_doc_id,version,employee_id,signed_name) values (biz_a,job,doc,1,emp_e,'Ed E'); assert false,'sign an old version'; exception when raise_exception then null; when unique_violation then assert false,'old version accepted'; end;

  -- Toolbox talks: attendees see their own talks only
  execute 'reset role'; execute as_user using m; execute 'set local role authenticated';
  insert into toolbox_talks(business_id,topic) values (biz_a,'PPE') returning id into talk;
  insert into toolbox_attendees(talk_id,business_id,employee_id) values (talk,biz_a,emp_e);
  execute 'reset role'; execute as_user using e; execute 'set local role authenticated';
  select count(*) into n from toolbox_talks; assert n=1,'attendee reads talk';
  execute 'reset role'; execute as_user using x; execute 'set local role authenticated';
  select count(*) into n from toolbox_talks; assert n=0,'non-attendee: no talk';

  -- Sent invoices: can't be deleted or put back to draft
  execute 'reset role'; insert into customers(business_id,company_name) values (biz_a,'C');
  insert into documents(business_id,kind,customer_id,status) select biz_a,'invoice',id,'sent' from customers where business_id=biz_a returning id into inv;
  execute as_user using a; execute 'set local role authenticated';
  delete from documents where id=inv; get diagnostics n=row_count; assert n=0,'sent invoice deleted';
  begin update documents set status='draft' where id=inv; assert false,'sent invoice back to draft'; exception when raise_exception then null; end;

  raise exception 'ALL SAFETY CHECKS PASSED';
end $$;
