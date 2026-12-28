import { createHash } from "node:crypto";
import type { EmailRecipient } from "@/types/database";

export type PlanRow = Pick<EmailRecipient, "id" | "address" | "school" | "status" | "batch_key">;

const CHUNK = 100; // Resend's limit per batch

/**
 * Splits who is still waiting into batches. Resend ignores a repeated key, so
 * parents who were already tried together keep the key they were tried with.
 */
export function planBatches(rows: PlanRow[]) {
  const isWaiting = (r: PlanRow) => r.status === "queued" || r.status === "failed";
  const waiting = rows.filter(isWaiting);
  // One parent getting it proves Resend took the whole batch, even if its reply got lost.
  const accepted = new Set(rows.filter((r) => !isWaiting(r)).map((r) => r.batch_key));
  const tried = Map.groupBy(
    waiting.filter((r) => r.batch_key !== null && !accepted.has(r.batch_key)),
    (r) => r.batch_key!
  );
  const batches = [...tried].map(([key, group]) => ({ key, rows: group }));

  const fresh = waiting.filter((r) => r.batch_key === null);
  for (let i = 0; i < fresh.length; i += CHUNK) {
    const group = fresh.slice(i, i + CHUNK);
    const key = createHash("sha256").update(group.map((r) => r.id).join()).digest("hex");
    batches.push({ key, rows: group });
  }
  return {
    alreadySent: waiting.filter((r) => r.batch_key !== null && accepted.has(r.batch_key)).map((r) => r.id),
    batches,
  };
}
