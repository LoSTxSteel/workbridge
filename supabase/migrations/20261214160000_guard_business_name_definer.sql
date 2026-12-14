-- The Stripe webhook updates businesses with the service role, which can't enter the private schema.
-- Running the guard as its owner lets those updates through; the rule itself (only support renames) is unchanged.
alter function private.guard_business_name() security definer;
