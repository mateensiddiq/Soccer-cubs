// When a monthly family is first charged.
//
// Normally: the full price today, then on the same day every month (Stripe
// does this by itself). If a new school has a `first_billing_date` that's
// still ahead, the card is saved now and the first charge waits until then.
// That date is moved forward to the 1st of a month, so a typo can only delay
// a launch, never charge early.
//
// Families who joined before December 28, 2026 are billed on the 1st. That's
// set on their subscriptions in Stripe, so nothing here touches them.

import { easternDateParts, easternMidnight, formatDate } from "./easternTime";

export function computeMonthlyBillingPlan(
  firstBillingDate: string | null,
  now: Date = new Date()
): { trialEnd?: number; startsOn: string | null; day: number } {
  if (firstBillingDate) {
    const [y, m, d] = firstBillingDate.split("-").map(Number);
    const first = new Date(Date.UTC(y, d === 1 ? m - 1 : m, 1));
    const trialEnd = easternMidnight(first.getUTCFullYear(), first.getUTCMonth() + 1, 1);
    if (trialEnd * 1000 > now.getTime()) {
      return { trialEnd, startsOn: formatDate(first.toISOString().slice(0, 10)), day: 1 };
    }
  }
  return { startsOn: null, day: easternDateParts(now).day };
}
