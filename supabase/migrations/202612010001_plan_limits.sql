-- Plan limits, usage telemetry, and billing-period cost tracking.
-- Values mirror src/config/plans.ts and app/plans.py — keep all three in sync.

alter table public.subscriptions
  add column if not exists sessions_per_day integer,
  add column if not exists messages_per_session_per_day integer,
  add column if not exists monthly_cost_usd numeric(12,6) not null default 0,
  add column if not exists billing_period_start timestamptz not null default now();

-- Drop legacy hard-coded limit constraints FIRST — the backfill below would
-- otherwise violate the old checks (e.g. starter pinned to 15 minutes).
-- Plan limits are enforced in the Next.js BFF and FastAPI backend
-- (single source: src/config/plans.ts + app/plans.py).
alter table public.subscriptions drop constraint if exists starter_video_limit;
alter table public.subscriptions drop constraint if exists pro_video_limit;

-- Backfill existing rows to the new plan defaults.
update public.subscriptions
set video_minutes_limit = 45,
    sessions_per_day = 5,
    messages_per_session_per_day = 10
where tier = 'starter';

update public.subscriptions
set video_minutes_limit = 120,
    sessions_per_day = 10,
    messages_per_session_per_day = 50
where tier = 'pro';

-- Starter subscription trigger now provisions the full plan shape.
create or replace function public.create_starter_subscription()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.subscriptions(
    user_id, tier, status, video_minutes_limit, chat_queries_per_day,
    sessions_per_day, messages_per_session_per_day, monthly_cost_usd, billing_period_start
  )
  values (new.id, 'starter', 'active', 45, null, 5, 10, 0, now())
  on conflict (user_id) do nothing;
  return new;
end;
$$;

-- Atomically add estimated API cost for the current billing period.
-- Resets monthly_cost_usd when billing_period_start is older than 30 days.
create or replace function public.increment_monthly_cost(p_user_id text, p_cost_usd numeric)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  current_cost numeric;
begin
  update public.subscriptions
  set monthly_cost_usd = case
        when billing_period_start < now() - interval '30 days' then p_cost_usd
        else monthly_cost_usd + p_cost_usd
      end,
      billing_period_start = case
        when billing_period_start < now() - interval '30 days' then now()
        else billing_period_start
      end,
      updated_at = now()
  where user_id = p_user_id
  returning monthly_cost_usd into current_cost;
  return coalesce(current_cost, 0);
end;
$$;

revoke all on function public.increment_monthly_cost(text, numeric) from public, anon, authenticated;
grant execute on function public.increment_monthly_cost(text, numeric) to service_role;
