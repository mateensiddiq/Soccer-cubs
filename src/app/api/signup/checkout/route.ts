import { supabaseAdmin } from "@/lib/supabase";
import { getStripe } from "@/lib/stripe";
import { signupSchema } from "@/lib/validation";
import { getSignupCharge } from "@/lib/signupCharge";
import { clientIp, TOO_MANY_REQUESTS, withinRateLimit } from "@/lib/rateLimit";
import { siteUrl } from "@/lib/siteUrl";

export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = signupSchema.safeParse(json);

  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid form data." },
      { status: 400 }
    );
  }

  const form = parsed.data;
  const { locationId, classGroupId } = form;

  if (!(await withinRateLimit("checkout", await clientIp(), 20, 60 * 60))) {
    return Response.json({ error: TOO_MANY_REQUESTS }, { status: 429 });
  }

  const db = supabaseAdmin();

  const charge = await getSignupCharge(locationId, form.session);
  if ("error" in charge) {
    return Response.json({ error: charge.error }, { status: charge.status });
  }
  // What we save as agreed to must be what was on their screen.
  if (
    form.summary !== charge.summary ||
    form.agreement !== charge.agreement ||
    form.termsVersion !== charge.termsVersion
  ) {
    return Response.json(
      { error: "The payment details just changed. Please check them again.", changed: true },
      { status: 409 }
    );
  }

  if (classGroupId) {
    const { data: group } = await db
      .from("class_groups")
      .select("id")
      .eq("id", classGroupId)
      .eq("location_id", locationId)
      .eq("active", true)
      .maybeSingle();
    if (!group) {
      return Response.json({ error: "Class time not found." }, { status: 404 });
    }
  }

  const now = new Date().toISOString();
  const { data: enrollment, error: enrollmentError } = await db
    .from("enrollments")
    .insert({
      location_id: locationId,
      session_id: charge.sessionId,
      is_full_year: charge.isFullYear,
      class_group_id: classGroupId || null,
      child_name: `${form.childFirstName} ${form.childLastName}`,
      child_dob: form.childDob,
      child_address: form.childAddress,
      child_city: form.childCity,
      child_state: form.childState,
      child_zip: form.childZip,
      notes: form.notes || null,
      parent_name: form.parentName,
      parent_email: form.parentEmail,
      parent_phone: form.parentPhone,
      parent2_name: form.parent2Name || null,
      parent2_phone: form.parent2Phone || null,
      emergency1_name: form.emergency1Name,
      emergency1_phone: form.emergency1Phone,
      emergency2_name: form.emergency2Name || null,
      emergency2_phone: form.emergency2Phone || null,
      allergies: form.allergies,
      emergency_care_ok_at: now,
      activity_ok_at: now,
      photos_families: form.photosFamilies,
      photos_public: form.photosPublic,
      referred_by: form.referredBy || null,
      source: form.source || null,
      terms_agreed_at: now,
      terms_version: charge.termsVersion,
      terms_wording: `${charge.summary}\n[x] ${charge.agreement}`,
      status: "pending",
    })
    .select("id")
    .single();

  if (enrollmentError || !enrollment) {
    console.error("Failed to create enrollment", enrollmentError);
    return Response.json(
      { error: "Something went wrong on our end. Please try again." },
      { status: 500 }
    );
  }

  const stripe = getStripe();

  const session = await stripe.checkout.sessions.create({
    mode: charge.mode,
    line_items: [{ price: charge.stripePriceId, quantity: 1 }],
    allow_promotion_codes: true,
    // Paid days later, the monthly charge day would no longer match what they agreed to.
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
    customer_email: form.parentEmail,
    client_reference_id: enrollment.id,
    ...(charge.mode === "subscription"
      ? {
          subscription_data: {
            metadata: { enrollment_id: enrollment.id },
            ...(charge.trialEnd ? { trial_end: charge.trialEnd } : {}),
          },
        }
      : { customer_creation: "always" as const }),
    metadata: { enrollment_id: enrollment.id },
    success_url: `${siteUrl()}/signup/success${classGroupId ? `?class=${classGroupId}` : ""}`,
    cancel_url: `${siteUrl()}/signup/${locationId}`,
  });

  if (!session.url) {
    return Response.json(
      { error: "Could not start checkout. Please try again." },
      { status: 500 }
    );
  }

  return Response.json({ url: session.url });
}
