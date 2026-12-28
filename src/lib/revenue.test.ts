import assert from "node:assert/strict";
import { test } from "node:test";
import { sessionsPaidFor, sumRevenue, type MoneyLine, type SchoolShare } from "./revenue.ts";

const shares = new Map<string, SchoolShare>([
  ["kiddie", { school: "Kiddie", percent: 15 }],
  ["harmony", { school: "Harmony", cents: 3000 }],
]);
const line = (l: Partial<MoneyLine>): MoneyLine => ({
  type: "charge",
  amount: 10000,
  fee: 0,
  customer: null,
  chargeAmount: l.amount ?? 10000,
  ...l,
});

test("takes off Stripe fees, 15% for one school and a flat amount for another", () => {
  const r = sumRevenue(
    [
      line({ customer: "sugarland", fee: 320 }),
      line({ customer: "kiddie", fee: 320 }),
      line({ customer: "harmony", amount: 57500, fee: 1698 }),
      line({ type: "stripe_fee", amount: -140 }),
      line({ type: "payout", amount: -50000 }),
    ],
    shares
  );
  assert.deepEqual(r, {
    paid: 77500,
    refunds: 0,
    fees: 2478,
    schools: [
      { school: "Kiddie", cents: 1500 },
      { school: "Harmony", cents: 3000 },
    ],
    kept: 70522,
  });
});

test("a refund gives back the same part of the school's share", () => {
  const r = sumRevenue(
    [
      line({ customer: "kiddie" }),
      line({ type: "refund", customer: "kiddie", amount: -10000, chargeAmount: 10000 }),
      line({ customer: "harmony", amount: 60000 }),
      line({ type: "refund", customer: "harmony", amount: -20000, chargeAmount: 60000 }),
    ],
    shares
  );
  assert.equal(r.refunds, 30000);
  assert.deepEqual(r.schools.map((s) => s.cents), [0, 2000]);
  assert.equal(r.kept, 38000);
});

test("Remaining Sessions counts every session not over on the day they joined", () => {
  const sessions = ["2026-11-09", "2027-01-25", "2027-03-29", "2027-05-17"].map((end_date) => ({
    end_date,
  }));
  assert.equal(sessionsPaidFor(true, "2026-09-02", sessions), 4);
  assert.equal(sessionsPaidFor(true, "2026-11-17", sessions), 3);
  assert.equal(sessionsPaidFor(false, "2026-11-17", sessions), 1);
});
