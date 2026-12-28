-- Lets a template set its own subject. "(School Name)" in a subject becomes
-- each parent's own school. Run once in Supabase SQL Editor BEFORE publishing
-- the matching code. Safe to re-run.
alter table email_templates add column if not exists subject text not null default '';
alter table email_recipients add column if not exists school text not null default '';
update email_templates set subject = 'Soccer Cubs at (School Name)'
where name = 'Weekly session recap' and subject = '';
