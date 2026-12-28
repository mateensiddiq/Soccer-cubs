-- Admin home screen: remembers pauses and cancellations from Stripe, and
-- lists parents to follow up with. Run once in Supabase SQL Editor BEFORE
-- publishing the admin hub. Safe to re-run.
alter table enrollments add column if not exists paused_until timestamptz;
-- When a requested cancellation takes effect.
alter table enrollments add column if not exists cancel_at timestamptz;
-- When the membership actually ended.
alter table enrollments add column if not exists canceled_at timestamptz;

create table if not exists alerts (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references enrollments(id) on delete cascade,
  kind text not null check (kind in ('canceled', 'paused', 'payment_failed')),
  effective_at timestamptz,
  stripe_event_id text unique,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
alter table alerts enable row level security;
grant all on table alerts to service_role;
