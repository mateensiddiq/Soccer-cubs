import assert from "node:assert/strict";
import { test } from "node:test";
import { groupFamilies, recipientsOf, schoolFor, withSchool, type Audience, type EnrollmentForEmail } from "./audience.ts";

const row = (
  child_name: string,
  parent_email: string,
  location_id: string,
  class_group_id: string | null,
  status: EnrollmentForEmail["status"]
): EnrollmentForEmail => ({ child_name, parent_name: parent_email, parent_email, location_id, class_group_id, status });

const families = groupFamilies(
  [
    row("Leo", "tara@x.com", "sla", "old", "active"),
    row("Mia", " Tara@X.com", "sla", "young", "active"),
    row("Max", "morgan@x.com", "ka", null, "paused"),
    row("Eli", "fran@x.com", "sla", "old", "past"),
    // Left one school but still enrolled at another.
    row("Ana", "both@x.com", "sla", "old", "past"),
    row("Ana", "both@x.com", "har", null, "active"),
    row("Zed", "gone@x.com", "sla", "old", "active"),
  ],
  new Set(["gone@x.com"])
);
const to = (a: Partial<Audience>) =>
  recipientsOf(families, { statuses: [], classes: [], picked: [], excluded: [], ...a }).map((f) => f.email);

test("siblings get one email and unsubscribed parents get none", () => {
  assert.deepEqual(to({ statuses: ["active"] }), ["both@x.com", "tara@x.com"]);
  assert.deepEqual(to({ statuses: ["active"], classes: ["young"] }), ["tara@x.com"]);
  assert.deepEqual(to({ picked: ["gone@x.com"] }), []);
});

test("the status and the class must belong to the same child", () => {
  assert.deepEqual(to({ statuses: ["active"], classes: ["sla"] }), ["tara@x.com"]);
  assert.deepEqual(to({ statuses: ["active"], classes: ["sla", "har"] }), ["both@x.com", "tara@x.com"]);
});

test("past families leaves out anyone with a child still enrolled", () => {
  assert.deepEqual(to({ statuses: ["past"] }), ["fran@x.com"]);
});

test("hand-picked parents are added and unticked ones are removed", () => {
  assert.deepEqual(to({ statuses: ["active"], picked: ["morgan@x.com"], excluded: ["tara@x.com"] }), [
    "both@x.com",
    "morgan@x.com",
  ]);
});

test("the subject names the school the email is about", () => {
  const schools = [
    { id: "sla", name: "Sugarland" },
    { id: "har", name: "Harmony" },
    { id: "ka", name: "Kiddie" },
  ];
  const school = (email: string, a: Partial<Audience>) =>
    schoolFor(
      families.find((f) => f.email === email)!,
      { statuses: [], classes: [], picked: [], excluded: [], ...a },
      schools
    );
  assert.equal(school("tara@x.com", { statuses: ["active"] }), "Sugarland");
  // Left Sugarland, so an update to active families is about Harmony.
  assert.equal(school("both@x.com", { statuses: ["active"] }), "Harmony");
  assert.equal(school("morgan@x.com", { picked: ["morgan@x.com"] }), "Kiddie");
  assert.equal(withSchool("Soccer Cubs at (School Name)", ["Kiddie"]), "Soccer Cubs at Kiddie");
  assert.equal(withSchool("Class is cancelled", ["Kiddie"]), "Class is cancelled");
});
