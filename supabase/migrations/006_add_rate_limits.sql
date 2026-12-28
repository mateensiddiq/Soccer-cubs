-- Counts recent attempts so logins, forms and billing links can't be
-- hammered by bots. Run once in Supabase SQL Editor. Safe to re-run.
create table if not exists rate_limits (
  key text primary key,
  hits integer not null,
  window_ends_at timestamptz not null
);
alter table rate_limits enable row level security;

create or replace function hit_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  current_hits integer;
begin
  delete from public.rate_limits where window_ends_at < now() - interval '1 day';

  insert into public.rate_limits as r (key, hits, window_ends_at)
  values (p_key, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (key) do update set
    hits = case when r.window_ends_at <= now() then 1 else r.hits + 1 end,
    window_ends_at = case when r.window_ends_at <= now()
      then excluded.window_ends_at else r.window_ends_at end
  returning r.hits into current_hits;

  return current_hits <= p_max;
end;
$$;

revoke execute on function hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function hit_rate_limit(text, integer, integer) to service_role;
