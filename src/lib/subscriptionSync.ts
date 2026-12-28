import type Stripe from "stripe";

function isoOrNull(unixSeconds: number | null | undefined): string | null {
  return unixSeconds ? new Date(unixSeconds * 1000).toISOString() : null;
}

/** The enrollment columns that mirror a Stripe subscription. */
export function enrollmentFieldsFrom(subscription: Stripe.Subscription) {
  const status =
    subscription.status === "past_due" || subscription.status === "active"
      ? subscription.status
      : null;
  return {
    ...(status ? { status } : {}),
    paused_until: isoOrNull(subscription.pause_collection?.resumes_at),
    cancel_at: isoOrNull(subscription.cancel_at),
  };
}
