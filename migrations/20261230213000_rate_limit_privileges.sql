-- Lock rate-limit RPC/table to service role (Node API). Data API callers must not bump counters.
-- Rollback (new migration):
--   grant execute on function public.shelfdrop_rate_limit_bump(text, text, text, timestamptz) to authenticated, anon;
--   grant select on table public.shelfdrop_rate_counters to authenticated, anon;

revoke all on table public.shelfdrop_rate_counters from public;
revoke all on table public.shelfdrop_rate_counters from anon;
revoke all on table public.shelfdrop_rate_counters from authenticated;

revoke all on function public.shelfdrop_rate_limit_bump(text, text, text, timestamptz) from public;
revoke all on function public.shelfdrop_rate_limit_bump(text, text, text, timestamptz) from anon;
revoke all on function public.shelfdrop_rate_limit_bump(text, text, text, timestamptz) from authenticated;

grant select, insert, update, delete on table public.shelfdrop_rate_counters to service_role;
grant execute on function public.shelfdrop_rate_limit_bump(text, text, text, timestamptz) to service_role;