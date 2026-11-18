// Billing logic for "monthly" pricing_mode locations (currently Sugarland
// Learning Academy and Kiddie Academy of Leesburg), shared between the quote
// endpoint (which only ever describes a price to the browser) and the
// checkout endpoint (which actually creates the Stripe subscription).
//
// Two separate policies, checked in order:
//
// 1. Pre-launch: if the location has a future `first_billing_date`, nobody
//    is charged until that date — the subscription is created now (card
//    saved) but its first invoice is deferred via `trial_end`. The
//    configured date is snapped forward to the 1st of its month (or the
//    next month's 1st, if it isn't already the 1st) so a typo here can't
//    anchor a whole location's billing to the wrong day.
//
// 2. Once billing is live (no `first_billing_date`, or it's in the past),
//    a parent signing up mid-month only gets part of the month's classes,
//    so they're billed less for that first, partial month:
//      - Day 1-17: full price charged today as a one-time line item;
//        then the full price starting the 1st of next month.
//      - Day 18-24: 50% off, charged today, for whatever's left of this
//        month; then the full price starting the 1st of next month.
//      - Day 25-end: free for the rest of this month; then the full price
//        starting the 1st of next month.
//
// In every case, the subscription's recurring invoice is deferred via
// `trial_end` to the 1st of next month, so every subscription's billing
// anchor ends up on the 1st no matter what day someone signs up.

import { easternDateParts, easternMidnight, formatDate } from "./easternTime";

function firstOfNextMonthEastern(now: Date): { unix: number; iso: string } {
  const { year, month } = easternDateParts(now);
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const iso = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;
  return { unix: easternMidnight(nextYear, nextMonth, 1), iso };
}

// Snaps a configured `first_billing_date` to a 1st-of-the-month timestamp,
// so a typo (e.g. the 15th instead of the 1st) can't anchor a whole
// location's billing to the wrong day the way day 1-17 signups once did.
// Never snaps earlier than the configured date, only forward to the next
// 1st, so a mistake can only delay a launch, never charge early.
function snapToFirstOfMonthEastern(y: number, m: number, d: number): { unix: number; iso: string } {
  if (d === 1) {
    return { unix: easternMidnight(y, m, 1), iso: `${y}-${String(m).padStart(2, "0")}-01` };
  }
  const nextMonth = m === 12 ? 1 : m + 1;
  const nextYear = m === 12 ? y + 1 : y;
  return {
    unix: easternMidnight(nextYear, nextMonth, 1),
    iso: `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`,
  };
}

function formatMoney(cents: number) {
  const amount = cents / 100;
  return amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(2);
}

export interface MonthlyBillingPlan {
  /** Unix-seconds timestamp to pass as the subscription's `trial_end`. */
  trialEnd?: number;
  /** Cents to charge today as a one-time line item alongside the subscription. */
  immediateChargeCents?: number;
  /** Line-item name for `immediateChargeCents`, shown on the Stripe checkout page and receipt. */
  immediateChargeLabel?: string;
  /** Parent-facing message describing the above, shown at checkout and in the confirmation email. */
  billingNote?: string;
}

export function computeMonthlyBillingPlan(
  location: { first_billing_date: string | null; monthly_price_cents: number | null },
  now: Date = new Date()
): MonthlyBillingPlan {
  if (location.first_billing_date) {
    const [y, m, d] = location.first_billing_date.split("-").map(Number);
    const { unix: billingStart, iso: billingStartIso } = snapToFirstOfMonthEastern(y, m, d);
    if (billingStart * 1000 > now.getTime()) {
      return {
        trialEnd: billingStart,
        billingNote: `First charge on ${formatDate(billingStartIso)}, then monthly after that.`,
      };
    }
  }

  const price = location.monthly_price_cents;
  if (price == null) return {};

  const { day } = easternDateParts(now);
  const { unix: nextMonthUnix, iso: nextMonthIso } = firstOfNextMonthEastern(now);
  const nextMonthLabel = formatDate(nextMonthIso);
  const fullPriceLabel = formatMoney(price);

  if (day >= 25) {
    return {
      trialEnd: nextMonthUnix,
      billingNote: `Free trial for the rest of this month. Any classes your child attends this month are on us. Then $${fullPriceLabel}/mo starting ${nextMonthLabel}.`,
    };
  }

  if (day >= 18) {
    const discountedCents = Math.round(price / 2);
    return {
      trialEnd: nextMonthUnix,
      immediateChargeCents: discountedCents,
      immediateChargeLabel: "Prorated first month (50% off)",
      billingNote: `50% off your first month: pay $${formatMoney(discountedCents)} today for any classes this month, then $${fullPriceLabel}/mo starting ${nextMonthLabel}.`,
    };
  }

  // Day 1-17: full price today, but charged as a one-time line item with
  // the subscription's first real invoice deferred to the 1st of next
  // month. This keeps every subscription's recurring billing date pinned
  // to the 1st, regardless of what day someone signs up.
  return {
    trialEnd: nextMonthUnix,
    immediateChargeCents: price,
    immediateChargeLabel: "First month",
    billingNote: `Pay $${fullPriceLabel} today for this month, then $${fullPriceLabel}/mo starting ${nextMonthLabel}.`,
  };
}
