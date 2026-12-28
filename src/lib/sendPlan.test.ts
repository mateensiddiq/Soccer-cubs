import assert from "node:assert/strict";
import { test } from "node:test";
import { planBatches, type PlanRow } from "./sendPlan.ts";

const row = (id: string, status: PlanRow["status"], batch_key: string | null = null): PlanRow => ({
  id,
  address: `${id}@example.com`,
  school: "Sugarland",
  status,
  batch_key,
});
const ids = (plan: ReturnType<typeof planBatches>) => plan.batches.map((b) => b.rows.map((r) => r.id));

test("only waiting parents are sent to, 100 at a time", () => {
  const rows = Array.from({ length: 101 }, (_, i) => row(`p${i}`, "queued"));
  const plan = planBatches([...rows, row("done", "sent", "old")]);
  assert.deepEqual(plan.batches.map((b) => b.rows.length), [100, 1]);
  assert.notEqual(plan.batches[0].key, plan.batches[1].key);
});

test("a retry reuses the key the parents were first tried with", () => {
  const plan = planBatches([row("a", "failed", "k1"), row("b", "queued", "k1"), row("c", "failed")]);
  assert.equal(plan.batches[0].key, "k1");
  assert.deepEqual(ids(plan), [["a", "b"], ["c"]]);
});

test("if one parent got it, the rest of that batch is not sent again", () => {
  const plan = planBatches([row("a", "delivered", "k1"), row("b", "failed", "k1")]);
  assert.deepEqual(plan.alreadySent, ["b"]);
  assert.deepEqual(plan.batches, []);
});

test("an address Resend refused can still be retried on its own", () => {
  const plan = planBatches([row("a", "sent", "k1"), row("b", "failed")]);
  assert.deepEqual(plan.alreadySent, []);
  assert.deepEqual(ids(plan), [["b"]]);
});
