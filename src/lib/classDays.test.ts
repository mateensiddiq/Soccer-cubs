import assert from "node:assert/strict";
import { test } from "node:test";
import { classesOn, classLength, parseTimeRange, type ClassSchool } from "./classDays.ts";

test("start time takes the right half of the day", () => {
  assert.deepEqual(parseTimeRange("12:25 - 1:00 PM"), { start: 745, end: 780 });
  assert.deepEqual(parseTimeRange("11:30 - 12:15 PM"), { start: 690, end: 735 });
  assert.deepEqual(parseTimeRange("10:00 - 10:30 AM"), { start: 600, end: 630 });
  assert.equal(parseTimeRange(null), null);
});

test("lists the day's classes in time order and skips breaks between sessions", () => {
  const schools: ClassSchool[] = [
    { id: "sla", name: "SLA", class_day: "Wednesdays", pricing_mode: "monthly" },
    { id: "har", name: "Harmony", class_day: "Wednesdays", pricing_mode: "sessions" },
  ];
  const groups = [
    { id: "a", location_id: "sla", label: "Ages 4-5", time_range: "2:30 - 3:00 PM" },
    { id: "b", location_id: "har", label: "After School", time_range: "12:25 - 1:00 PM" },
  ];
  const sessions = [{ location_id: "har", start_date: "2026-11-16", end_date: "2027-01-25" }];
  const ids = (iso: string) => classesOn(iso, schools, groups, sessions).map((c) => c.groupId);
  assert.deepEqual(ids("2026-12-30"), ["b", "a"]);
  assert.deepEqual(ids("2027-01-27"), ["a"]);
  assert.deepEqual(ids("2026-12-31"), []);
});

test("class length comes from the saved times", () => {
  assert.equal(classLength(["2:30 - 3:00 PM", "3:15 - 3:45 PM"]), 30);
  assert.equal(classLength(["12:25 - 1:00 PM"]), 35);
  assert.equal(classLength(["2:30 - 3:00 PM", "3:15 - 4:00 PM"]), null);
  assert.equal(classLength([null]), null);
  assert.equal(classLength([]), null);
});
