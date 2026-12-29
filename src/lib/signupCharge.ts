import "server-only";
import { formatDate } from "./easternTime";
import { computeMonthlyBillingPlan } from "./monthlyBilling";
import { signupWording, TERMS_VERSION } from "./signupTerms";
import { supabaseAdmin } from "./supabase";

/** What the form sends as `session` to buy every session that's left. */
export const ALL_SESSIONS = "all";

const NOT_SET_UP =
  "This isn't set up for online payment yet. Please contact us and we'll help you enroll.";

const fail = (error: string, status: number) => ({ error, status }) as const;

/** Works out the price and the words to agree to. The price shown and the price charged both come from here. */
export async function getSignupCharge(locationId: string, sessionChoice?: string) {
  const db = supabaseAdmin();
  const { data: location } = await db
    .from("locations")
    .select(
      "id, name, active, pricing_mode, stripe_price_id, monthly_price_cents, full_year_price_cents, full_year_stripe_price_id, first_billing_date"
    )
    .eq("id", locationId)
    .single();
  if (!location?.active) return fail("Location not found.", 404);

  if (location.pricing_mode === "monthly") {
    const cents = location.monthly_price_cents as number | null;
    if (!location.stripe_price_id || cents == null) return fail(NOT_SET_UP, 400);
    const { trialEnd, startsOn, day } = computeMonthlyBillingPlan(location.first_billing_date);
    return {
      mode: "subscription" as const,
      label: location.name as string,
      cents,
      stripePriceId: location.stripe_price_id as string,
      trialEnd,
      sessionId: null,
      isFullYear: false,
      termsVersion: TERMS_VERSION,
      ...signupWording({ every: "month", cents, day, startsOn }),
    };
  }

  if (!sessionChoice) return fail("Please choose a session.", 400);

  // Only sessions still open for sign-ups, so this never promises one that's over.
  const { data: sessions } = await db
    .from("sessions")
    .select("id, name, start_date, end_date, price_cents, stripe_price_id")
    .eq("location_id", locationId)
    .eq("active", true)
    .order("display_order", { ascending: true });

  const isFullYear = sessionChoice === ALL_SESSIONS;
  const session = sessions?.find((s) => s.id === sessionChoice);
  if (!isFullYear && !session) return fail("Session not found.", 404);

  const cents: number | null = isFullYear ? location.full_year_price_cents : session!.price_cents;
  const stripePriceId: string | null = isFullYear
    ? location.full_year_stripe_price_id
    : session!.stripe_price_id;
  if (!stripePriceId || cents == null) return fail(NOT_SET_UP, 400);

  const label = isFullYear
    ? `Remaining Sessions (${(sessions ?? []).map((s) => s.name).join(", ")})`
    : `${session!.name} (${formatDate(session!.start_date)} – ${formatDate(session!.end_date)})`;
  return {
    mode: "payment" as const,
    label,
    cents,
    stripePriceId,
    trialEnd: undefined,
    sessionId: isFullYear ? null : (session!.id as string),
    isFullYear,
    termsVersion: TERMS_VERSION,
    ...signupWording({ every: "once", cents, covers: label }),
  };
}
