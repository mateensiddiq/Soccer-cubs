import { after } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase";
import { createBillingToken, exactIlike } from "@/lib/billingToken";
import { escapeHtml, sendParentEmail, sendOwnerNotification } from "@/lib/email";
import { clientIp, TOO_MANY_REQUESTS, withinRateLimit } from "@/lib/rateLimit";
import { siteUrl } from "@/lib/siteUrl";

const bodySchema = z.object({
  email: z.string().trim().max(200).email().toLowerCase(),
});

// Always responds with the same generic message whether or not the email
// matches an enrollment, so this endpoint can't be used to check who has
// signed up.
export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);

  if (!parsed.success) {
    return Response.json({ error: "Please enter a valid email." }, { status: 400 });
  }

  const { email } = parsed.data;
  const allowed =
    (await withinRateLimit("billing-link-ip", await clientIp(), 10, 60 * 60)) &&
    (await withinRateLimit("billing-link-email", email, 5, 60 * 60));
  if (!allowed) {
    return Response.json({ error: TOO_MANY_REQUESTS }, { status: 429 });
  }

  // Look up and send after responding, so neither the timing nor a failed
  // send reveals whether the email is on file.
  after(() => sendBillingLink(email).catch((err) => console.error("Failed to send billing link", err)));

  return Response.json({
    message:
      "If we found an account with that email, a link to manage your subscription is on its way.",
  });
}

async function sendBillingLink(email: string) {
  const { data: enrollment, error } = await supabaseAdmin()
    .from("enrollments")
    .select("stripe_customer_id, child_name, parent_name, parent_email")
    .ilike("parent_email", exactIlike(email))
    .not("stripe_customer_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!enrollment?.stripe_customer_id) return;

  const token = createBillingToken(enrollment.stripe_customer_id);
  const link = `${siteUrl()}/billing/manage?token=${encodeURIComponent(token)}`;

  await sendParentEmail(
    enrollment.parent_email,
    "Manage your Soccer Cubs subscription",
    `
      <p>Here's your secure link to manage your Soccer Cubs subscription:</p>
      <p><a href="${link}">${link}</a></p>
      <p>This link expires in 15 minutes. If you didn't request this, you can ignore this email.</p>
    `
  );

  // Heads up for you — doesn't include the actual magic link, just who asked.
  try {
    await sendOwnerNotification(
      `${enrollment.parent_name} requested to manage their subscription`,
      `
        <p><strong>${escapeHtml(enrollment.parent_name)}</strong> (${escapeHtml(enrollment.parent_email)}) just requested a link to manage or cancel their subscription for <strong>${escapeHtml(enrollment.child_name)}</strong>.</p>
        <p>They were emailed a secure link directly, so no action is needed unless they reach out to you.</p>
      `
    );
  } catch (err) {
    console.error("Failed to send owner billing-request notification", err);
  }
}
