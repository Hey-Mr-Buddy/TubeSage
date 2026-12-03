-- Billing intervals: monthly (30-day) and yearly (365-day) Pro passes.

alter table public.payment_orders
  add column if not exists billing_interval text not null default 'monthly'
    check (billing_interval in ('monthly', 'yearly'));

alter table public.subscriptions
  add column if not exists billing_interval text not null default 'monthly'
    check (billing_interval in ('monthly', 'yearly')),
  add column if not exists expires_at timestamptz;

-- Backfill: existing Pro rows get a 30-day expiry from billing_period_start.
update public.subscriptions
set expires_at = billing_period_start + interval '30 days'
where tier = 'pro' and expires_at is null;
