-- 0010_rate_limits.sql
-- Shared fixed-window rate limiter. Vercel runs many serverless instances, so per-instance
-- in-memory counters do not hold; this keeps one counter per (scope, user) in Postgres.
-- Only the service role may call it (the web server uses the admin client), so a signed-in
-- user cannot burn another user's quota through PostgREST.

create table if not exists public.rate_limit_buckets (
  key text primary key,
  count integer not null,
  reset_at timestamptz not null
);

-- RLS on with no policies: invisible to anon/authenticated; the service role bypasses RLS.
alter table public.rate_limit_buckets enable row level security;

create or replace function public.rate_limit_hit(p_key text, p_limit integer, p_window_seconds integer)
returns table (allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_count integer;
  v_reset timestamptz;
begin
  insert into public.rate_limit_buckets as b (key, count, reset_at)
  values (p_key, 1, v_now + make_interval(secs => p_window_seconds))
  on conflict (key) do update
    set count = case when b.reset_at <= v_now then 1 else b.count + 1 end,
        reset_at = case when b.reset_at <= v_now then v_now + make_interval(secs => p_window_seconds) else b.reset_at end
  returning b.count, b.reset_at into v_count, v_reset;

  return query select v_count <= p_limit, greatest(0, p_limit - v_count), v_reset;
end;
$$;

revoke all on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;

-- Expired buckets are harmless (they reset on next hit); prune old ones occasionally.
create or replace function public.rate_limit_prune()
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.rate_limit_buckets where reset_at < now() - interval '1 day';
$$;

revoke all on function public.rate_limit_prune() from public, anon, authenticated;
grant execute on function public.rate_limit_prune() to service_role;
