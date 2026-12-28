-- Parent email composer: templates, drafts and sent emails, who got each one,
-- unsubscribes, and photo storage. Run once in Supabase SQL Editor BEFORE
-- publishing the composer. Safe to re-run.
create table if not exists email_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  greeting text not null,
  sign_off text not null,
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
