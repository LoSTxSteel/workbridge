-- Demo rebuild: sent quotes and invoices lock their lines, so add lines while drafts and send them after.
create or replace function private.seed_demo(bid uuid)
 returns void language plpgsql security definer set search_path to ''
as $$
declare
  d date := current_date;
  c_ng uuid; c_tv uuid; c_jp uuid; c_bf uuid; c_ag uuid; c_rc uuid;
  e_mark uuid; e_dan uuid; e_lee uuid; e_sam uuid; e_tom uuid; e_gary uuid; e_kyle uuid;
  j1 uuid; j2 uuid; j3 uuid; j4 uuid; j5 uuid; j6 uuid; j7 uuid; j8 uuid;
  v1 uuid; v2 uuid; v3 uuid; h1 uuid; h2 uuid; h3 uuid; k1 uuid; k2 uuid;
  q1 uuid; q2 uuid; q3 uuid; i1 uuid; i2 uuid; i3 uuid;
begin
  if not exists (select 1 from public.businesses where id = bid and is_demo) then
    raise exception 'not a demo business';
  end if;
  perform set_config('app.deleting_business', '1', true);
  delete from public.document_payments where business_id = bid;
  update public.documents set status = 'draft' where business_id = bid; -- sent documents lock their lines
  delete from public.document_lines where business_id = bid;
  delete from public.documents where business_id = bid;
  delete from public.document_counters where business_id = bid;
  delete from public.job_documents where business_id = bid;
  delete from public.job_vehicles where business_id = bid;
  delete from public.job_assignments where business_id = bid;
  delete from public.transactions where business_id = bid;
  delete from public.expenses where business_id = bid;
  delete from public.bills where business_id = bid;
  delete from public.hires where business_id = bid;
  delete from public.kit_inspections where business_id = bid;
  delete from public.kit where business_id = bid;
  delete from public.leave_requests where business_id = bid;
  delete from public.employee_certificates where business_id = bid;
  delete from public.employees where business_id = bid;
  delete from public.jobs where business_id = bid;
  delete from public.customers where business_id = bid;
  delete from public.vehicles where business_id = bid;
  delete from public.renewals where business_id = bid;
  delete from public.notifications where business_id = bid;

  -- Customers
  insert into public.customers (business_id, company_name, contact_name, phone, email, address) values
    (bid, 'Northgate Homes Ltd', 'Sarah Whitfield', '01325 555 0101', 'sarah@northgate-homes.example', 'Unit 4, Faverdale, Darlington DL3 0PZ') returning id into c_ng;
  insert into public.customers (business_id, company_name, contact_name, phone, email, address) values
    (bid, 'Tees Valley Builders', 'Craig Holt', '01642 555 0144', 'craig@teesvalleybuilders.example', '18 Portrack Lane, Stockton TS18 2PP') returning id into c_tv;
  insert into public.customers (business_id, company_name, contact_name, phone, email, address) values
    (bid, 'Mrs J Patterson', 'Jean Patterson', '07700 900 412', 'jean.patterson@example.com', '7 Oakfield Road, Shildon DL4 1AB') returning id into c_jp;
  insert into public.customers (business_id, company_name, contact_name, phone, email, address) values
    (bid, 'Brookfield Developments', 'Amir Shah', '0191 555 0177', 'amir@brookfield-dev.example', 'Mandale House, Durham DH1 1TH') returning id into c_bf;
  insert into public.customers (business_id, company_name, contact_name, phone, email, address) values
    (bid, 'Aycliffe Garden Centre', 'Paul Dent', '01325 555 0190', 'paul@aycliffegardens.example', 'Heighington Lane, Newton Aycliffe DL5 6AH') returning id into c_ag;
  insert into public.customers (business_id, company_name, contact_name, phone, email, address) values
    (bid, 'Riverside Care Home', 'Helen Ward', '01388 555 0123', 'office@riversidecare.example', 'Bridge Street, Bishop Auckland DL14 7AA') returning id into c_rc;

  -- Crew and subcontractors
  insert into public.employees (business_id, full_name, phone, job_title, employment_status, pay_type, pay_rate, start_date) values
    (bid, 'Mark Robson', '07700 900 101', 'Foreman', 'employed', 'hourly', 22.50, d - 1400) returning id into e_mark;
  insert into public.employees (business_id, full_name, phone, job_title, employment_status, pay_type, pay_rate, start_date) values
    (bid, 'Dan Hughes', '07700 900 102', 'Groundworker', 'employed', 'hourly', 17.00, d - 800) returning id into e_dan;
  insert into public.employees (business_id, full_name, phone, job_title, employment_status, pay_type, pay_rate, start_date) values
    (bid, 'Lee Carr', '07700 900 103', 'Plant operator', 'employed', 'hourly', 19.50, d - 600) returning id into e_lee;
  insert into public.employees (business_id, full_name, phone, job_title, employment_status, pay_type, pay_rate, start_date) values
    (bid, 'Sam Bell', '07700 900 104', 'Labourer', 'employed', 'hourly', 13.50, d - 120) returning id into e_sam;
  insert into public.employees (business_id, full_name, phone, job_title, employment_status, pay_type, pay_rate, start_date, cis_status, utr) values
    (bid, 'Tom Fletcher', '07700 900 105', 'Bricklayer', 'subcontractor', 'daily', 180, d - 300, 'registered', '1234567890') returning id into e_tom;
  insert into public.employees (business_id, full_name, phone, job_title, employment_status, pay_type, pay_rate, start_date, cis_status, utr) values
    (bid, 'Gary Nixon Drainage', '07700 900 106', 'Drainage subcontractor', 'subcontractor', 'daily', 220, d - 500, 'gross', '2345678901') returning id into e_gary;
  insert into public.employees (business_id, full_name, phone, job_title, employment_status, pay_type, pay_rate, start_date) values
    (bid, 'Kyle Morgan', '07700 900 107', 'Apprentice groundworker', 'employed', 'hourly', 9.50, d - 60) returning id into e_kyle;

  insert into public.employee_certificates (business_id, employee_id, name, kind, expires_on) values
    (bid, e_mark, 'SMSTS', 'qualification', d + 400),
    (bid, e_mark, 'First Aid at Work', 'training', d + 20),
    (bid, e_mark, 'CSCS Gold (Supervisor)', 'qualification', d + 700),
    (bid, e_dan, 'CSCS Green (Labourer)', 'qualification', d + 35),
    (bid, e_lee, 'CPCS A59 360 Excavator', 'qualification', d + 300),
    (bid, e_lee, 'CPCS A09 Forward Dumper', 'qualification', d - 5),
    (bid, e_sam, 'CSCS Green (Labourer)', 'qualification', d + 900),
    (bid, e_tom, 'CSCS Blue (Skilled worker)', 'qualification', d + 500),
    (bid, e_kyle, 'Asbestos awareness', 'training', d + 330);

  -- Vans and hired plant
  insert into public.vehicles (business_id, registration, make_model, mot_due, insurance_due, tax_due, service_due) values
    (bid, 'NK21 GWX', 'Ford Transit Tipper', d + 14, d + 120, d + 200, d + 45) returning id into v1;
  insert into public.vehicles (business_id, registration, make_model, mot_due, insurance_due, tax_due, service_due) values
    (bid, 'NL70 DGR', 'Isuzu D-Max', d + 160, d + 9, d + 90, d + 70) returning id into v2;
  insert into public.vehicles (business_id, registration, make_model, mot_due, insurance_due, tax_due, service_due) values
    (bid, 'NA19 BKT', 'Iveco Daily Crew Cab', d + 250, d + 220, d + 30, d - 3) returning id into v3;

  -- Jobs (completed ones are finished at the end, after their costs)
  insert into public.jobs (business_id, name, customer_id, site_address, description, start_date, due_date, status, value) values
    (bid, 'Plot 12-18 foundations and drainage', c_ng, 'Northgate Meadows, Newton Aycliffe DL5 4QS', 'Strip foundations, foul and surface water drainage for 7 plots.', d - 21, d + 14, 'in_progress', 38500) returning id into j1;
  insert into public.jobs (business_id, name, customer_id, site_address, description, start_date, due_date, status, value) values
    (bid, 'Driveway and patio', c_jp, '7 Oakfield Road, Shildon DL4 1AB', 'Dig out, MOT type 1 sub-base, block paved driveway and sandstone patio.', d - 4, d + 6, 'in_progress', 8650) returning id into j2;
  insert into public.jobs (business_id, name, customer_id, site_address, description, start_date, due_date, status, value) values
    (bid, 'Car park extension', c_ag, 'Heighington Lane, Newton Aycliffe DL5 6AH', '24 extra spaces, kerbs, tarmac and soakaway.', d - 10, d + 25, 'in_progress', 46200) returning id into j3;
  insert into public.jobs (business_id, name, customer_id, site_address, description, start_date, due_date, status, value) values
    (bid, 'Ramp and level access path', c_rc, 'Bridge Street, Bishop Auckland DL14 7AA', 'Concrete ramp with handrails and a level path to the garden.', d + 7, d + 18, 'planned', 12400) returning id into j4;
  insert into public.jobs (business_id, name, customer_id, site_address, description, start_date, due_date, status, value) values
    (bid, 'Site clearance and reduced dig', c_bf, 'Mill Lane plot, Durham DH1 3QD', 'Clear site and reduce level by 450mm ahead of 4 new houses.', d + 21, d + 40, 'planned', 21750) returning id into j5;
  insert into public.jobs (business_id, name, customer_id, site_address, description, start_date, due_date, status, value) values
    (bid, 'Drainage repair', c_tv, 'Yarm Road, Stockton TS18 3RS', 'Waiting for the client to confirm the new manhole position.', d - 30, d + 10, 'on_hold', 4300) returning id into j6;
  insert into public.jobs (business_id, name, customer_id, site_address, description, start_date, due_date, status, value) values
    (bid, 'Garage base', c_tv, 'Elm Close, Stockton TS19 7BZ', 'Reinforced concrete slab for a double garage.', d - 60, d - 45, 'in_progress', 6900) returning id into j7;
  insert into public.jobs (business_id, name, customer_id, site_address, description, start_date, due_date, status, value) values
    (bid, 'Footpath and kerbing', c_ng, 'Northgate Meadows phase 1, Newton Aycliffe', 'Footpaths, dropped kerbs and edging for phase 1.', d - 75, d - 50, 'in_progress', 15800) returning id into j8;

  insert into public.job_assignments (business_id, job_id, employee_id) values
    (bid, j1, e_mark), (bid, j1, e_lee), (bid, j1, e_gary), (bid, j1, e_kyle),
    (bid, j2, e_dan), (bid, j2, e_sam), (bid, j2, e_tom),
    (bid, j3, e_mark), (bid, j3, e_lee), (bid, j3, e_dan),
    (bid, j4, e_dan), (bid, j4, e_sam);

  insert into public.hires (business_id, machine, machine_type, supplier, reference, job_id, start_date, expected_return, rate, rate_period) values
    (bid, 'Kubota KX057 5t excavator', 'Excavator', 'Speedy Plant Hire', 'SPH-44821', j1, d - 21, d + 14, 145, 'day') returning id into h1;
  insert into public.hires (business_id, machine, machine_type, supplier, reference, job_id, start_date, expected_return, rate, rate_period) values
    (bid, 'Thwaites 3t swivel dumper', 'Dumper', 'Speedy Plant Hire', 'SPH-44822', j3, d - 10, d - 1, 55, 'day') returning id into h2;
  insert into public.hires (business_id, machine, machine_type, supplier, reference, job_id, start_date, expected_return, actual_return, rate, rate_period) values
    (bid, 'Bomag roller 120', 'Roller', 'North East Hire', 'NEH-2290', j8, d - 70, d - 63, d - 63, 260, 'week') returning id into h3;
  insert into public.job_vehicles (business_id, job_id, vehicle_id, on_job_from) values
    (bid, j1, v1, d - 21), (bid, j2, v2, d - 4), (bid, j3, v3, d - 10);
  insert into public.job_vehicles (business_id, job_id, hire_id, on_job_from) values
    (bid, j1, h1, d - 21), (bid, j3, h2, d - 10);

  -- Money in and out on the jobs
  insert into public.transactions (business_id, direction, amount, date, category, description, job_id, customer_id, supplier, status, quantity, unit) values
    (bid, 'out', 4820, d - 18, 'Materials', 'Concrete C25 for foundations', j1, null, 'Hanson Concrete', 'paid', 52, 'm3'),
    (bid, 'out', 1960, d - 12, 'Materials', '150mm and 100mm drainage pipe and fittings', j1, null, 'Jewson Darlington', 'paid', null, null),
    (bid, 'out', 2610, d - 7, 'Wages', 'Crew wages week 3', j1, null, null, 'paid', null, null),
    (bid, 'out', 310, d - 5, 'Fuel', 'Red diesel for excavator', j1, null, 'Certas Energy', 'paid', 300, 'litres'),
    (bid, 'in', 15000, d - 8, 'Job payment', 'Stage payment 1', j1, c_ng, null, 'paid', null, null),
    (bid, 'out', 1745, d - 3, 'Materials', 'Marshalls block paving and kerbs', j2, null, 'Travis Perkins', 'paid', 92, 'm2'),
    (bid, 'out', 640, d - 3, 'Materials', 'MOT type 1 sub-base', j2, null, 'Breedon Aggregates', 'paid', 32, 'tonnes'),
    (bid, 'out', 3900, d - 6, 'Materials', 'Tarmac and kerbs', j3, null, 'Tarmac Ltd', 'unpaid', null, null),
    (bid, 'out', 1880, d - 7, 'Wages', 'Crew wages', j3, null, null, 'paid', null, null),
    (bid, 'out', 980, d - 52, 'Materials', 'Concrete and mesh', j7, null, 'Hanson Concrete', 'paid', null, null),
    (bid, 'out', 1150, d - 50, 'Wages', 'Crew wages', j7, null, null, 'paid', null, null),
    (bid, 'out', 3200, d - 65, 'Materials', 'Kerbs, edging and path sub-base', j8, null, 'Jewson Darlington', 'paid', null, null),
    (bid, 'out', 4100, d - 58, 'Wages', 'Crew wages', j8, null, null, 'paid', null, null),
    (bid, 'in', 18960, d - 20, 'Job payment', 'Invoice INV-0002 paid', j8, c_ng, null, 'paid', null, null),
    (bid, 'out', 120, d - 2, 'Office', 'Phone and software', null, null, null, 'paid', null, null);
  -- CIS: Tom (20% deduction) and Gary (paid gross)
  insert into public.transactions (business_id, direction, amount, date, category, description, job_id, employee_id, status, cis_materials, cis_deduction) values
    (bid, 'out', 1080, d - 2, 'Subcontractor', 'Tom Fletcher, 6 days brickwork', j2, e_tom, 'paid', 0, 216),
    (bid, 'out', 1540, d - 9, 'Subcontractor', 'Gary Nixon Drainage, drainage runs', j1, e_gary, 'paid', 220, 0);

  -- Received invoices, expenses, renewals
  insert into public.bills (business_id, supplier, invoice_number, invoice_date, due_date, amount, vat, category, job_id, status) values
    (bid, 'Speedy Plant Hire', 'INV-88213', d - 14, d + 16, 2030, 406, 'Machinery hire', j1, 'unpaid'),
    (bid, 'Tarmac Ltd', 'T-55120', d - 6, d + 24, 3900, 780, 'Materials', j3, 'unpaid');
  insert into public.expenses (business_id, date, description, category, amount, supplier, job_id, employee_id, paid_with) values
    (bid, d - 3, 'Diesel for D-Max', 'Fuel', 68.40, 'Shell Newton Aycliffe', j2, e_dan, 'own'),
    (bid, d - 9, 'Site lunch for crew', 'Food and subsistence', 32.50, 'Greggs', j1, e_mark, 'own'),
    (bid, d - 1, 'Tile cutter blade', 'Tools', 24.99, 'Screwfix', j2, e_sam, 'company');
  insert into public.renewals (business_id, name, category, due_date, provider) values
    (bid, 'Public liability insurance', 'Business insurance', d + 28, 'Hiscox'),
    (bid, 'Waste carrier licence', 'Licence or certificate', d + 140, 'Environment Agency');

  -- Harnesses and checks
  insert into public.kit (business_id, name, kind, serial_number, employee_id, last_inspected, inspect_every_months, next_inspection, inspected_by) values
    (bid, 'Full body harness', 'Harness', 'HB-2231', e_mark, d - 170, 6, d + 12, 'Mark Robson') returning id into k1;
  insert into public.kit (business_id, name, kind, serial_number, employee_id, last_inspected, inspect_every_months, next_inspection, inspected_by) values
    (bid, 'Full body harness', 'Harness', 'HB-2232', e_dan, d - 40, 6, d + 140, 'Mark Robson') returning id into k2;
  insert into public.kit_inspections (business_id, kit_id, inspected_on, inspected_by, result) values
    (bid, k1, d - 170, 'Mark Robson', 'pass'), (bid, k2, d - 40, 'Mark Robson', 'pass');

  -- Leave
  insert into public.leave_requests (business_id, employee_id, start_date, end_date, kind, note, status) values
    (bid, e_dan, d + 12, d + 16, 'holiday', 'Family holiday', 'pending'),
    (bid, e_lee, d + 30, d + 30, 'holiday', 'Hospital appointment', 'approved');

  -- Quotes and invoices (the database numbers them QUO-0001, INV-0001, ... in this order)
  insert into public.documents (business_id, kind, number, customer_id, job_id, issue_date, due_date, status) values
    (bid, 'quote', 'Q-0001', c_rc, j4, d - 12, d + 18, 'draft') returning id into q1;
  insert into public.documents (business_id, kind, number, customer_id, job_id, issue_date, due_date, status) values
    (bid, 'quote', 'Q-0002', c_bf, j5, d - 5, d + 25, 'draft') returning id into q2;
  insert into public.documents (business_id, kind, number, customer_id, issue_date, due_date, status) values
    (bid, 'quote', 'Q-0003', c_ag, d - 1, d + 29, 'draft') returning id into q3;
  insert into public.documents (business_id, kind, number, customer_id, job_id, issue_date, due_date, status, reverse_charge) values
    (bid, 'invoice', 'INV-0001', c_tv, j7, d - 44, d - 14, 'draft', true) returning id into i1;
  insert into public.documents (business_id, kind, number, customer_id, job_id, issue_date, due_date, status) values
    (bid, 'invoice', 'INV-0002', c_ng, j8, d - 48, d - 18, 'draft') returning id into i2;
  insert into public.documents (business_id, kind, number, customer_id, job_id, issue_date, due_date, status) values
    (bid, 'invoice', 'INV-0003', c_ng, j1, d - 8, d + 22, 'draft') returning id into i3;
  insert into public.document_lines (business_id, document_id, position, description, quantity, unit_price, vat_rate) values
    (bid, q1, 1, 'Break out and excavate for ramp', 1, 1850, 20),
    (bid, q1, 2, 'Concrete ramp 1:15 with brushed finish', 1, 6200, 20),
    (bid, q1, 3, 'Galvanised handrails', 14, 135, 20),
    (bid, q1, 4, 'Level access path, 18m', 18, 115, 20),
    (bid, q2, 1, 'Site clearance and muck away', 1, 9800, 20),
    (bid, q2, 2, 'Reduced level dig, 450mm', 1, 11950, 20),
    (bid, q3, 1, 'Additional 12 parking spaces', 12, 950, 20),
    (bid, i1, 1, 'Reinforced concrete garage base 6m x 6m', 1, 6900, 20),
    (bid, i2, 1, 'Footpaths and kerbing, phase 1', 1, 15800, 20),
    (bid, i3, 1, 'Stage payment 1: foundations plots 12-15', 1, 12500, 20);
  -- Lines go on while drafts; then each one is sent (paying an invoice marks it paid by itself)
  update public.documents set status = 'accepted' where id = q1;
  update public.documents set status = 'sent' where id in (q2, i1, i2, i3);
  insert into public.document_payments (business_id, document_id, amount, paid_on, method) values
    (bid, i2, 18960, d - 20, 'Bank transfer'),
    (bid, i3, 15000, d - 8, 'Bank transfer');

  -- Finish the completed jobs last, so their costs went in first
  update public.jobs set status = 'completed', completed_date = d - 46 where id = j7;
  update public.jobs set status = 'completed', completed_date = d - 52, customer_paid_on = d - 20 where id = j8;

  delete from public.audit_log where business_id = bid; -- the rebuild isn't anyone's activity
end $$;
