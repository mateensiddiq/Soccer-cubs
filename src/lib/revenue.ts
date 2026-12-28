/** One line of the month's Stripe activity, in cents. Money out is negative. */
export type MoneyLine = {
  type: string;
  amount: number;
  fee: number;
  customer: string | null;
  /** The full payment this line belongs to, so a part refund returns part of a share. */
  chargeAmount: number | null;
};

/** What a school is owed from one family's payment. */
export type SchoolShare = { school: string; percent: number } | { school: string; cents: number };

// shortcut: matched by school name, so renaming a school means updating it here.
// Move to a column on locations when rates need editing from the admin hub.
export const SCHOOL_RATES: Record<string, { percent: number } | { perSessionCents: number }> = {
  "Kiddie Academy of Leesburg": { percent: 15 },
  "Harmony Church Preschool": { perSessionCents: 1000 },
};

/** A Remaining Sessions kid pays once for every session not over when they joined. */
export function sessionsPaidFor(
  isFullYear: boolean,
  joinedIso: string,
  sessions: { end_date: string }[]
): number {
  return isFullYear ? sessions.filter((s) => s.end_date >= joinedIso).length : 1;
}

export function sumRevenue(lines: MoneyLine[], shares: Map<string, SchoolShare>) {
  let paid = 0;
  let refunds = 0;
  let fees = 0;
  const owed = new Map<string, number>();
  for (const line of lines) {
    // Moving money to the bank isn't earning or spending it.
    if (/^(payout|topup|transfer|reserve)/.test(line.type)) continue;
    fees += line.fee;
    if (line.type === "stripe_fee") {
      fees -= line.amount;
      continue;
    }
    if (line.type === "charge" || line.type === "payment") paid += line.amount;
    else refunds -= line.amount;

    const share = line.customer ? shares.get(line.customer) : undefined;
    if (!share || !line.chargeAmount) continue;
    const cut =
      "percent" in share
        ? (line.amount * share.percent) / 100
        : (share.cents * line.amount) / line.chargeAmount;
    owed.set(share.school, (owed.get(share.school) ?? 0) + Math.round(cut));
  }
  const schools = [...owed].map(([school, cents]) => ({ school, cents }));
  const kept = paid - refunds - fees - schools.reduce((sum, s) => sum + s.cents, 0);
  return { paid, refunds, fees, schools, kept };
}
