import assert from "node:assert/strict";
import { test } from "node:test";
import { dayOfMonth, isAParent, signupWording } from "./signupTerms.ts";

test("monthly wording says what is charged and when", () => {
  const { summary, agreement } = signupWording({ every: "month", cents: 10000, day: 28, startsOn: null });
  assert.equal(
    summary,
    "$100 today, then $100 every month on the 28th until you cancel. Cancel anytime online at joinsoccercubs.com/billing. Not happy in your first 2 weeks? Full refund."
  );
  assert.equal(
    agreement,
    "I agree to the Terms, and I understand my card will be charged $100 every month until I cancel."
  );
});

test("a one-time payment never mentions monthly charges", () => {
  const w = signupWording({ every: "once", cents: 17500, covers: "Session 4" });
  assert.doesNotMatch(w.summary + w.agreement, /month/);
});

test("a school that hasn't started billing doesn't say it charges today", () => {
  const w = signupWording({ every: "month", cents: 10000, day: 1, startsOn: "Sep 1" });
  assert.match(w.summary, /^Nothing today\. \$100 on Sep 1, then \$100 every month on the 1st until/);
});

test("days of the month read properly", () => {
  assert.deepEqual([1, 2, 3, 11, 12, 13, 21, 22, 23].map(dayOfMonth), [
    "the 1st", "the 2nd", "the 3rd", "the 11th", "the 12th", "the 13th", "the 21st", "the 22nd", "the 23rd",
  ]);
  assert.equal(dayOfMonth(31), "the 31st (or the last day of shorter months)");
});

test("the emergency contact can't be a parent", () => {
  const parents = [{ name: "Tara Test", phone: "(703) 555-0101" }, { name: "", phone: "" }];
  assert.equal(isAParent({ name: " tara  test", phone: "7035550199" }, parents), true);
  assert.equal(isAParent({ name: "Gran Test", phone: "+1 703-555-0101" }, parents), true);
  assert.equal(isAParent({ name: "Gran Test", phone: "7035550199" }, parents), false);
});
