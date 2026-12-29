import { z } from "zod";
import { getSignupCharge } from "@/lib/signupCharge";

const bodySchema = z.object({
  locationId: z.string().uuid(),
  session: z.string().max(100).optional(),
});

// This is the only endpoint that ever returns a price to the browser, and
// only for the single location/session the parent just selected — never a
// list of all locations' or sessions' prices.
export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const charge = await getSignupCharge(parsed.data.locationId, parsed.data.session);
  if ("error" in charge) {
    return Response.json({ error: charge.error }, { status: charge.status });
  }
  const { label, cents, summary, agreement, termsVersion } = charge;
  return Response.json({ label, cents, summary, agreement, termsVersion });
}
