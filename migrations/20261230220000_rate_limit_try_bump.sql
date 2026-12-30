-- Atomic rate-limit bump: increment only when count < p_max; returns -1 at cap (no increment).
-- Rollback (new migration):
--   drop function if exists public.shelfdrop_rate_limit_try_bump(text, text, text, timestamptz, integer);

create or replace function public.shelfdrop_rate_limit_try_bump(
  p_scope text,
  p_bucket_id text,
  p_window_key text,
  p_expires_at timestamptz,
  p_max integer
) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count integer;
begin
  if p_max is null or p_max < 1 then
    raise exception 'p_max must be positive';
  end if;
  delete from public.shelfdrop_rate_counters where expires_at < now();
  insert into public.shelfdrop_rate_counters (scope, bucket_id, window_key, count, expires_at)
  values (p_scope, p_bucket_id, p_window_key, 1, p_expires_at)
  on conflict (scope, bucket_id, window_key)
  do update set count = public.shelfdrop_rate_counters.count + 1
    where public.shelfdrop_rate_counters.count < p_max
  returning count into new_count;
  if new_count is null then
    return -1;
  end if;
  return new_count;
end;
$$;

revoke all on function public.shelfdrop_rate_limit_try_bump(text, text, text, timestamptz, integer) from public;
revoke all on function public.shelfdrop_rate_limit_try_bump(text, text, text, timestamptz, integer) from anon;
revoke all on function public.shelfdrop_rate_limit_try_bump(text, text, text, timestamptz, integer) from authenticated;
grant execute on function public.shelfdrop_rate_limit_try_bump(text, text, text, timestamptz, integer) to service_role;