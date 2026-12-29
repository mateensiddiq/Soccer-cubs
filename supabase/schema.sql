-- Soccer Cubs database schema
-- Run this once in your Supabase project's SQL Editor (Project > SQL Editor > New query).
-- Safe to re-run: uses "if not exists" / "or replace" where possible.

create extension if not exists "pgcrypto";

-- Daycare locations & their (private) rates. Most locations bill a flat
-- monthly subscription ("monthly"); some (like a preschool running
-- school-quarter-style sessions) instead sell fixed-price "sessions" —
-- see the sessions table below. This is the table you'll edit by hand in
-- Table Editor to add a daycare or change a price later.
create table if not exists locations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  contact_name text,
  class_day text,
  active boolean not null default true,
  display_order integer not null default 0,
  pricing_mode text not null default 'monthly' check (pricing_mode in ('monthly', 'sessions')),
  monthly_price_cents integer,
  stripe_price_id text,
  full_year_price_cents integer,
  full_year_stripe_price_id text,
  -- If set (and in the future), a monthly location's first Stripe charge
  -- is deferred to this date instead of billing immediately on signup.
  -- Ignored once the date has passed.
  first_billing_date date,
  created_at timestamptz not null default now()
);

-- One row per session (e.g. "Session 1: Sept 14 - Nov 9"), only used by
-- locations with pricing_mode = 'sessions'.
create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references locations(id),
  name text not null,
  start_date date not null,
  end_date date not null,
  class_count integer not null,
  price_cents integer not null,
  stripe_price_id text,
  display_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- One row per named class time at a location (e.g. Sugarland's "Group 1:
-- 2:30-3:00pm, ages 2-3" and "Group 2: 3:15-3:45pm, ages 4-5"; Harmony's
-- single "After School" class). A location with only one active group
-- doesn't need a picker on the sign-up form — it's assumed automatically.
create table if not exists class_groups (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references locations(id),
  label text not null,
  age_range text,
  time_range text,
  display_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- One row per enrolled child, created automatically once payment succeeds.
create table if not exists enrollments (
  id uuid primary key default gen_random_uuid(),
  location_id uuid references locations(id),
  session_id uuid references sessions(id),
  is_full_year boolean not null default false,
  class_group_id uuid references class_groups(id),
  child_name text not null,
  child_dob date not null,
  child_address text,
  child_city text,
  child_state text,
  child_zip text,
  notes text,
  parent_name text not null,
  parent_email text not null,
  parent_phone text,
  parent2_name text,
  parent2_phone text,
  emergency1_name text not null default '',
  emergency1_phone text not null default '',
  emergency2_name text,
  emergency2_phone text,
  stripe_customer_id text,
  stripe_subscription_id text,
  status text not null default 'pending',
  -- When the "day before first class" welcome email was sent (or, for
  -- enrollments backfilled by a one-time send, when that ran). Null means
  -- not sent yet.
  welcome_email_sent_at timestamptz,
  created_at timestamptz not null default now()
);

-- Contact form + birthday/event inquiry submissions.
create table if not exists inquiries (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('contact', 'birthday')),
  name text not null,
  email text not null,
  phone text,
  event_date date,
  message text,
  created_at timestamptz not null default now()
);

-- Lock every table down completely at the database level. The site never
-- talks to Supabase from the browser — every read/write goes through a
-- Next.js server route using the service role key, so no public policies
-- are defined here on purpose. This is what keeps location prices out of
-- anything a parent's browser can see before they're supposed to.
alter table locations enable row level security;
alter table sessions enable row level security;
alter table class_groups enable row level security;
alter table enrollments enable row level security;
alter table inquiries enable row level security;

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

-- Parent email composer: templates, drafts and sent emails, who got each one,
-- unsubscribes, and photo storage. Run once in Supabase SQL Editor BEFORE
-- publishing the composer. Safe to re-run.
create table if not exists email_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  greeting text not null,
  sign_off text not null,
  -- Empty means Claude writes one. "(School Name)" becomes the parent's own school.
  subject text not null default '',
  -- How Claude should write it, and a past email to copy the voice from.
  guidance text not null default '',
  example text not null default '',
  show_skill_block boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists emails (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'draft' check (status in ('draft', 'sending', 'sent')),
  template_id uuid references email_templates(id) on delete set null,
  audience jsonb not null default '{"statuses":["active"],"classes":[],"picked":[],"excluded":[]}',
  note text not null default '',
  subject text not null default '',
  body text not null default '',
  photos text[] not null default '{}',
  -- Exactly what was sent, so later template edits never change history.
  html text,
  send_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz
);

-- One row per parent per email. The id is also their private unsubscribe link.
create table if not exists email_recipients (
  id uuid primary key default gen_random_uuid(),
  email_id uuid not null references emails(id) on delete cascade,
  address text not null,
  parent_name text not null,
  school text not null default '',
  status text not null default 'queued'
    check (status in ('queued', 'failed', 'sent', 'delivered', 'bounced', 'complained')),
  -- The Resend repeat-protection key this parent was last tried with.
  batch_key text,
  updated_at timestamptz not null default now(),
  unique (email_id, address)
);

create table if not exists email_optouts (
  address text primary key,
  created_at timestamptz not null default now()
);

create table if not exists admin_settings (
  key text primary key,
  value text not null
);

alter table email_templates enable row level security;
alter table emails enable row level security;
alter table email_recipients enable row level security;
alter table email_optouts enable row level security;
alter table admin_settings enable row level security;
grant all on table email_templates, emails, email_recipients, email_optouts, admin_settings
  to service_role;

-- Email apps must be able to load the photos, so files open by link. The
-- links are random and nothing can list them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('email-photos', 'email-photos', true, 4194304, '{image/jpeg}')
on conflict (id) do nothing;

insert into email_templates (name, greeting, sign_off, guidance, example, show_skill_block, created_at)
select name, greeting, sign_off, guidance, example, show_skill_block, now() + position * interval '1 second'
from (values
  (
    0,
    'Weekly session recap',
    'Hi Soccer Cubs Families,',
    E'Best,\nCoach Mateen\nSoccer Cubs',
    'Two or three warm paragraphs. Open with how much fun the class was and the warmup, then walk through each game: its name, how it is played, and the skill it builds. Finish with one short line thanking families or looking forward to next time.',
    E'We had such a fun time with the Cubs today! We started off with our usual warmup games to get everyone moving, then transitioned into our Silent Game, where I held up cones to signal different actions, one color meaning freeze, another meaning walk, with no verbal cues at all. The Cubs did a great job picking up on the visual signals and reacting quickly, which really helped build their awareness and focus.\n\nOnce we brought out the balls, we played a fun holiday-themed game called Captain''s Coming. The Cubs dribbled around our imaginary "pirate ship" and had to react to different commands as I called them out, things like fishing for lunch, becoming seasick, or scanning the horizon for land. We also threw in a Shark Attack element, where the Cubs had to dribble away from me as I chased them down.\n\nIt was another great session and I''m looking forward to the next one. Thank you!',
    true
  ),
  (
    1,
    'Skill block announcement',
    'Hi Soccer Cubs Families,',
    E'Best,\nCoach Mateen\nSoccer Cubs',
    'Announce what the Cubs will work on over the next several weeks. One paragraph on the skill and why it matters at this age, one on the kinds of games they will play, and a short closing line.',
    '',
    true
  ),
  (
    2,
    'General announcement',
    'Hi Soccer Cubs Families,',
    E'Best,\nCoach Mateen\nSoccer Cubs',
    'Put the important news in the first sentence, including any date, time or place. Keep it to one or two short paragraphs and say clearly if families need to do anything.',
    '',
    false
  )
) as t(position, name, greeting, sign_off, guidance, example, show_skill_block)
where not exists (select 1 from email_templates);
update email_templates set subject = 'Soccer Cubs at (School Name)'
where name = 'Weekly session recap' and subject = '';

-- Newer Supabase projects may not give the server access to tables by
-- default. Only the server's secret key gets access, never the browser.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;

-- Saves the safety and photo answers, the agreement to the Terms, who
-- referred a family and which flyer they came from. Run once in Supabase SQL
-- Editor BEFORE publishing the matching code. Safe to re-run.
alter table enrollments add column if not exists allergies text;
alter table enrollments add column if not exists emergency_care_ok_at timestamptz;
alter table enrollments add column if not exists activity_ok_at timestamptz;
-- Null means the parent didn't answer. Treat that as a no.
alter table enrollments add column if not exists photos_families boolean;
alter table enrollments add column if not exists photos_public boolean;
alter table enrollments add column if not exists referred_by text;
alter table enrollments add column if not exists source text;
-- When they agreed, the Terms' "Last updated" date, and the exact words shown.
alter table enrollments add column if not exists terms_agreed_at timestamptz;
alter table enrollments add column if not exists terms_version text;
alter table enrollments add column if not exists terms_wording text;
-- When a family who joined earlier was last emailed for these answers.
alter table enrollments add column if not exists answers_requested_at timestamptz;

