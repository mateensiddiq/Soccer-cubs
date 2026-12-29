// The exact words a parent agrees to before paying. Shown on the form, checked
// by the server and saved with the sign-up, so all three always match.

/** The Terms page's "Last updated" date. Change it whenever the Terms change. */
export const TERMS_VERSION = "December 28, 2026";

/** Where the browser keeps the flyer a parent came from. */
export const SOURCE_KEY = "signup-source";

const GUARANTEE = "Not happy in your first 2 weeks? Full refund.";

export type Charge =
  | { every: "month"; cents: number; day: number; startsOn: string | null }
  | { every: "once"; cents: number; covers: string };

export function money(cents: number): string {
  return `$${(cents / 100).toFixed(cents % 100 === 0 ? 0 : 2)}`;
}

/** "the 28th". Stripe charges on the last day of months that are too short. */
export function dayOfMonth(day: number): string {
  const suffix = day >= 11 && day <= 13 ? "th" : (["th", "st", "nd", "rd"][day % 10] ?? "th");
  return `the ${day}${suffix}${day > 28 ? " (or the last day of shorter months)" : ""}`;
}

export function signupWording(charge: Charge): { summary: string; agreement: string } {
  const price = money(charge.cents);
  if (charge.every === "once") {
    return {
      summary: `${price} today, one time, for ${charge.covers}. It doesn't renew. ${GUARANTEE}`,
      agreement: `I agree to the Terms, and I understand my card will be charged ${price} today.`,
    };
  }
  const start = charge.startsOn
    ? `Nothing today. ${price} on ${charge.startsOn}`
    : `${price} today`;
  return {
    summary: `${start}, then ${price} every month on ${dayOfMonth(charge.day)} until you cancel. Cancel anytime online at joinsoccercubs.com/billing. ${GUARANTEE}`,
    agreement: `I agree to the Terms, and I understand my card will be charged ${price} every month until I cancel.`,
  };
}

export const SAME_PERSON =
  "The emergency contact needs to be someone other than a parent, with their own phone number.";

/** True when the emergency contact is really one of the parents. */
export function isAParent(
  contact: { name: string; phone: string },
  parents: { name?: string; phone?: string }[]
): boolean {
  const name = (s = "") => s.trim().toLowerCase().replace(/\s+/g, " ");
  const phone = (s = "") => s.replace(/\D/g, "").slice(-10);
  return parents.some(
    (p) =>
      (name(p.name) !== "" && name(p.name) === name(contact.name)) ||
      (phone(p.phone) !== "" && phone(p.phone) === phone(contact.phone))
  );
}
