import { supabaseAdmin } from "@/lib/supabase";
import { getStripe } from "@/lib/stripe";
import { enrollmentFieldsFrom } from "@/lib/subscriptionSync";

// Runs daily (see vercel.json). Copies pauses and scheduled cancellations
// from Stripe onto the roster: fills in ones from before we tracked them,
// and repairs any webhook that never arrived.
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    console.error("Missing CRON_SECRET environment variable.");
    return Response.json({ error: "Cron not configured." }, { status: 500 });
  }
  if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const db = supabaseAdmin();
  let synced = 0;
  let failed = 0;
  for await (const subscription of getStripe().subscriptions.list({ limit: 100 })) {
    const { error } = await db
      .from("enrollments")
      .update(enrollmentFieldsFrom(subscription))
      .eq("stripe_subscription_id", subscription.id)
      .in("status", ["active", "past_due"]);
    if (error) {
      console.error("Failed to sync subscription", subscription.id, error.message);
      failed++;
    } else synced++;
  }
  return Response.json({ synced, failed }, { status: failed ? 500 : 200 });
}
