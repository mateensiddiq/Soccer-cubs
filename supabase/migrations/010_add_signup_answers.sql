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

-- Kiddie Academy's class is 30 minutes, not an hour.
update class_groups set time_range = '10:00 - 10:30 AM'
where time_range = '10:00 - 11:00 AM'
  and location_id in (select id from locations where name = 'Kiddie Academy of Leesburg');
