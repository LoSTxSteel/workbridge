-- Credit notes and invoice settling. Run in the Supabase SQL editor. It ends with ERROR "ALL CREDIT NOTE CHECKS PASSED":
-- that error is deliberate and undoes all the test data. Any other error names the check that failed.
do $$
declare a uuid := gen_random_uuid(); biz uuid; cust uuid; inv uuid; inv2 uuid; cn uuid; cn2 uuid; t record; s text; num text;
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data, email_confirmed_at) values (a, a||'@test.invalid','authenticated','authenticated','{"business_name":"CN A","full_name":"A"}', now());
  select business_id into biz from members where user_id = a;
  update businesses set status='active', billing_status='trialing', trial_ends_at=now()+interval '5 days' where id = biz;
  insert into customers(business_id, company_name) values (biz, 'C') returning id into cust;

  -- Invoice: £1,000 + 20% VAT = £1,200 due
  insert into documents(business_id, kind, customer_id) values (biz, 'invoice', cust) returning id into inv;
  insert into document_lines(business_id, document_id, description, quantity, unit_price, vat_rate, position) values (biz, inv, 'Work', 1, 1000, 20, 0);
  update documents set status = 'sent' where id = inv;

  -- Can't credit a draft
  insert into documents(business_id, kind, customer_id) values (biz, 'invoice', cust) returning id into inv2;
  begin insert into documents(business_id, kind, customer_id, credit_for) values (biz, 'credit_note', cust, inv2); assert false, 'credited a draft'; exception when raise_exception then null; end;

  -- £250 + VAT credit
  insert into documents(business_id, kind, customer_id, credit_for) values (biz, 'credit_note', cust, inv) returning id, number into cn, num;
  assert num like 'CN-%', 'credit note numbered CN-';
  insert into document_lines(business_id, document_id, description, quantity, unit_price, vat_rate, position) values (biz, cn, 'Refund', 1, 250, 20, 0);
  select balance, credited into t from document_totals where id = inv; assert t.balance = 1200 and t.credited = 0, 'draft credit note changes nothing';
  update documents set status = 'sent' where id = cn;
  select balance, credited into t from document_totals where id = inv; assert t.balance = 900 and t.credited = 300, 'issued credit takes £300 off';

  -- Can't credit more than the invoice
  insert into documents(business_id, kind, customer_id, credit_for) values (biz, 'credit_note', cust, inv) returning id into cn2;
  insert into document_lines(business_id, document_id, description, quantity, unit_price, vat_rate, position) values (biz, cn2, 'Too much', 1, 1000, 20, 0);
  begin update documents set status = 'sent' where id = cn2; assert false, 'over-credited'; exception when raise_exception then null; end;

  -- Paying the rest settles it; voiding the credit reopens it
  insert into document_payments(business_id, document_id, amount, paid_on) values (biz, inv, 900, current_date);
  select status into s from documents where id = inv; assert s = 'paid', 'payments + credits settle the invoice';
  update documents set status = 'void' where id = cn;
  select status into s from documents where id = inv; assert s = 'sent', 'voided credit reopens the invoice';
  select balance into t from document_totals where id = inv; assert t.balance = 300, 'balance back to £300';

  -- CIS invoice: paid once the amount after the deduction is received (this used to stay "sent")
  update documents set cis_rate = 20 where id = inv2;
  insert into document_lines(business_id, document_id, description, quantity, unit_price, vat_rate, is_labour, position) values (biz, inv2, 'Labour', 1, 1000, 0, true, 0);
  update documents set status = 'sent' where id = inv2;
  insert into document_payments(business_id, document_id, amount, paid_on) values (biz, inv2, 800, current_date);
  select status into s from documents where id = inv2; assert s = 'paid', 'CIS invoice paid after the deduction';

  raise exception 'ALL CREDIT NOTE CHECKS PASSED';
end $$;
