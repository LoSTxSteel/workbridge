-- Date the customer paid for the job in full (set by the "Mark customer paid" button or the job form).
alter table public.jobs add column customer_paid_on date;
