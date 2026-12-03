-- Razorpay billing: payment orders + webhook idempotency.
-- All writes go through the service role; no anon/authenticated policies.

create table if not exists public.payment_orders (
  id bigint generated always as identity primary key,
  razorpay_order_id text not null unique,
  razorpay_payment_id text,
  user_id text not null references public.users(id) on delete cascade,
  plan_tier text not null default 'pro',
  amount_paise integer not null,
  currency text not null default 'INR',
  status text not null default 'created' check (status in ('created', 'paid', 'failed')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists payment_orders_user_idx on public.payment_orders(user_id, created_at desc);

create table if not exists public.razorpay_webhook_events (
  event_id text primary key,
  event_type text not null,
  processed_at timestamptz not null default now()
);

alter table public.payment_orders enable row level security;
alter table public.razorpay_webhook_events enable row level security;

grant select, insert, update, delete on public.payment_orders, public.razorpay_webhook_events to service_role;
