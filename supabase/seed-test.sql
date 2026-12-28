-- Made-up schools and families for the TEST project only.
-- Stops itself if the database already has any schools in it.
do $$
declare
  sla uuid; ka uuid; har uuid;
  g45 uuid; g23 uuid; gka uuid; ghar uuid;
  s1 uuid; s2 uuid;
begin
  if exists (select 1 from locations) then
    raise exception 'This database already has schools. Is it the live one? Nothing was changed.';
  end if;

  insert into locations (name, address, class_day, display_order, pricing_mode, monthly_price_cents)
    values ('Sugarland Learning Academy', 'Test address', 'Wednesdays', 0, 'monthly', 9500) returning id into sla;
  insert into locations (name, address, class_day, display_order, pricing_mode, monthly_price_cents)
    values ('Kiddie Academy of Leesburg', 'Test address', 'Mondays', 1, 'monthly', 9500) returning id into ka;
  insert into locations (name, address, class_day, display_order, pricing_mode, full_year_price_cents)
    values ('Harmony Church Preschool', 'Test address', 'Wednesdays', 2, 'sessions', 40000) returning id into har;

  insert into class_groups (location_id, label, age_range, time_range, display_order)
    values (sla, 'Ages 4-5', '4-5', '2:30 - 3:00 PM', 0) returning id into g45;
  insert into class_groups (location_id, label, age_range, time_range, display_order)
    values (sla, 'Ages 2-3', '2-3', '3:15 - 3:45 PM', 1) returning id into g23;
  insert into class_groups (location_id, label, time_range) values (ka, 'Monday', '10:00 - 11:00 AM') returning id into gka;
  insert into class_groups (location_id, label, time_range) values (har, 'After School', '12:25 - 1:00 PM') returning id into ghar;

  insert into sessions (location_id, name, start_date, end_date, class_count, price_cents, display_order, active)
    values (har, 'Session 1', '2026-09-14', '2026-11-09', 8, 12000, 0, false) returning id into s1;
  insert into sessions (location_id, name, start_date, end_date, class_count, price_cents, display_order)
    values (har, 'Session 2', '2026-11-16', '2027-01-25', 8, 12000, 1) returning id into s2;
  insert into sessions (location_id, name, start_date, end_date, class_count, price_cents, display_order)
    values (har, 'Session 3', '2027-02-01', '2027-03-29', 8, 12000, 2);

  -- Leo and Mia share a parent, so emails to SLA should reach that parent once.
  insert into enrollments (location_id, class_group_id, session_id, is_full_year, child_name, child_dob,
    parent_name, parent_email, parent_phone, notes, status, created_at, welcome_email_sent_at)
  select l, g, s, fy, child, dob::date, parent, email, '703-555-01' || lpad(n::text, 2, '0'), note, st,
    now() - (days || ' days')::interval, now()
  from (values
    (1, sla, g45, null::uuid, false, 'Leo Testerson', '2021-12-03', 'Tara Testerson', 'tara@example.com', null, 'active', 100),
    (2, sla, g23, null, false, 'Mia Testerson', '2023-10-14', 'Tara Testerson', 'Tara@Example.com', 'Peanut allergy (test)', 'active', 100),
    (3, sla, g45, null, false, 'Noah Sample', '2022-02-20', 'Sam Sample', 'sam@example.com', null, 'active', 80),
    (4, sla, g23, null, false, 'Zoe Placeholder', '2023-08-01', 'Pat Placeholder', 'pat@example.com', null, 'past_due', 60),
    (5, sla, g45, null, false, 'Eli Former', '2021-11-11', 'Fran Former', 'fran@example.com', null, 'canceled', 110),
    (6, ka, gka, null, false, 'Ivy Example', '2022-05-05', 'Alex Example', 'alex@example.com', null, 'active', 90),
    (7, ka, gka, null, false, 'Max Mockman', '2022-07-19', 'Morgan Mockman', 'morgan@example.com', 'Shy at first (test)', 'active', 20),
    (8, ka, gka, null, false, 'Ruby Unfinished', '2022-09-09', 'Uma Unfinished', 'uma@example.com', null, 'pending', 3),
    (9, har, ghar, s1, false, 'Finn Sessionone', '2022-01-08', 'Sky Sessionone', 'sky@example.com', null, 'active', 105),
    (10, har, ghar, s2, false, 'Ada Sessiontwo', '2022-03-30', 'Terry Sessiontwo', 'terry@example.com', null, 'active', 45),
    (11, har, ghar, null, true, 'Gus Allyear', '2021-12-25', 'Ali Allyear', 'ali@example.com', null, 'active', 100)
  ) as t(n, l, g, s, fy, child, dob, parent, email, note, st, days);
end $$;
