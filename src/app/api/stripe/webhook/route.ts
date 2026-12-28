import Stripe from "stripe";
import { after } from "next/server";
import { getStripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase";
import { escapeHtml, sendOwnerNotification, sendParentEmail } from "@/lib/email";
import { siteUrl } from "@/lib/siteUrl";
import { computeMonthlyBillingPlan } from "@/lib/monthlyBilling";
import { buildWelcomeEmail } from "@/lib/emailTemplates";
import { easternDateParts, formatDate } from "@/lib/easternTime";
import { enrollmentFieldsFrom } from "@/lib/subscriptionSync";
import type { Alert } from "@/types/database";

// Live and test mode each sign with their own secret, even though both send
// to this same URL. STRIPE_WEBHOOK_SECRET_TEST is optional — set it to also
// accept test-mode events (e.g. for safely trying out changes) without ever
// touching STRIPE_WEBHOOK_SECRET, which is what verifies real live events.
function getWebhookSecrets(): string[] {
  return [process.env.STRIPE_WEBHOOK_SECRET, process.env.STRIPE_WEBHOOK_SECRET_TEST].filter(
    (secret): secret is string => Boolean(secret)
  );
}

// Puts a parent on the admin home screen's follow-up list. Keyed by event so
// a repeat delivery from Stripe never lists the same thing twice.
async function addAlert(
  eventId: string,
  enrollmentId: string,
  kind: Alert["kind"],
  effectiveAt: string | null = null
) {
  const { error } = await supabaseAdmin()
    .from("alerts")
    .upsert(
      {
        enrollment_id: enrollmentId,
        kind,
        effective_at: effectiveAt,
        stripe_event_id: `${eventId}:${kind}`,
      },
      { onConflict: "stripe_event_id", ignoreDuplicates: true }
    );
  if (error) console.error("Failed to save alert", error.message);
}

export async function POST(request: Request) {
  const webhookSecrets = getWebhookSecrets();
  if (webhookSecrets.length === 0) {
    console.error("Missing STRIPE_WEBHOOK_SECRET environment variable.");
    return Response.json({ error: "Webhook not configured." }, { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  const rawBody = await request.text();

  if (!signature) {
    return Response.json({ error: "Missing signature." }, { status: 400 });
  }

  const stripe = getStripe();
  let event: Stripe.Event | undefined;
  let verificationError: unknown;

  for (const secret of webhookSecrets) {
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, secret);
      break;
    } catch (err) {
      verificationError = err;
    }
  }

  if (!event) {
    console.error("Stripe webhook signature verification failed", verificationError);
    return Response.json({ error: "Invalid signature." }, { status: 400 });
  }

  const db = supabaseAdmin();

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const enrollmentId = session.metadata?.enrollment_id ?? session.client_reference_id;
      if (!enrollmentId) break;

      // Only a pending sign-up can be activated: Stripe may deliver the same
      // event twice, which must not resend emails or revive a canceled kid.
      const { data: enrollment, error } = await db
        .from("enrollments")
        .update({
          stripe_customer_id: session.customer as string,
          stripe_subscription_id: (session.subscription as string) ?? null,
          status: "active",
        })
        .eq("id", enrollmentId)
        .eq("status", "pending")
        .select(
          "child_name, parent_name, parent_email, location_id, is_full_year, created_at, locations(name, first_billing_date, monthly_price_cents), sessions(name), class_groups(label)"
        )
        .maybeSingle();

      if (error) {
        // A non-200 makes Stripe retry, so a paid sign-up is never lost.
        console.error("Failed to activate enrollment", error.message);
        return Response.json({ error: "Could not save enrollment." }, { status: 500 });
      }

      if (enrollment) {
        const enrollmentWithRelations = enrollment as unknown as {
          locations?: { name?: string; first_billing_date: string | null; monthly_price_cents: number | null };
          sessions?: { name?: string };
          class_groups?: { label?: string };
        };
        const locationName = enrollmentWithRelations.locations?.name ?? "your daycare";
        const groupLabel = enrollmentWithRelations.class_groups?.label;
        const billingUrl = `${siteUrl()}/billing`;
        const billingNote = enrollmentWithRelations.locations
          ? computeMonthlyBillingPlan(
              enrollmentWithRelations.locations,
              new Date(enrollment.created_at)
            ).billingNote
          : undefined;

        // Recurring monthly enrollments have a real subscription to manage;
        // one-time session/full-year payments don't, so don't point them at
        // a "manage subscription" page with nothing to show them.
        const isRecurring = Boolean(session.subscription);
        const enrollmentDetail = enrollment.is_full_year
          ? " for the full year"
          : enrollmentWithRelations.sessions?.name
            ? ` for ${enrollmentWithRelations.sessions.name}`
            : "";

        // Stripe expects a fast response to consider a webhook delivered —
        // the enrollment is already saved as active above, so send the
        // (slower, network-bound) emails after responding instead of
        // blocking on them. Blocking here previously caused real
        // deliveries to intermittently exceed Stripe's timeout and get
        // reported as failed, even though the enrollment itself saved fine.
        after(async () => {
          try {
            await sendParentEmail(
              enrollment.parent_email,
              "You're signed up for Soccer Cubs! ⚽",
              `
                <p>Hi ${escapeHtml(enrollment.parent_name)},</p>
                <p>${escapeHtml(enrollment.child_name)} is officially enrolled in Soccer Cubs at ${locationName}${enrollmentDetail}${groupLabel ? ` (${groupLabel})` : ""}! We can't wait to see them on the field.</p>
                ${billingNote ? `<p><strong>${billingNote}</strong></p>` : ""}
                ${
                  isRecurring
                    ? `<p>You can manage your subscription anytime from the <a href="${billingUrl}">Manage My Subscription</a> page.</p>`
                    : ""
                }
                <p>See you soon!<br/>Soccer Cubs</p>
              `
            );
          } catch (err) {
            console.error("Failed to send parent confirmation email", err);
          }

          try {
            const welcomeEmail = buildWelcomeEmail({
              childName: enrollment.child_name,
              locationName,
            });
            await sendParentEmail(enrollment.parent_email, welcomeEmail.subject, welcomeEmail.html);
            // Stops the daily cron from sending the same email again.
            await db
              .from("enrollments")
              .update({ welcome_email_sent_at: new Date().toISOString() })
              .eq("id", enrollmentId);
          } catch (err) {
            console.error("Failed to send welcome email", err);
          }

          try {
            await sendOwnerNotification(
              `New signup: ${enrollment.child_name}`,
              `<p><strong>${escapeHtml(enrollment.child_name)}</strong> just enrolled at <strong>${locationName}</strong>${groupLabel ? ` (${groupLabel})` : ""}.</p>
               <p>Parent: ${escapeHtml(enrollment.parent_name)} (${escapeHtml(enrollment.parent_email)})</p>`
            );
          } catch (err) {
            console.error("Failed to send owner notification email", err);
          }
        });
      }
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      const { data: enrollment } = await db
        .from("enrollments")
        .update({ status: "canceled", canceled_at: new Date().toISOString(), paused_until: null })
        .eq("stripe_subscription_id", subscription.id)
        .select("id, child_name, parent_name, parent_email, cancel_at, locations(name)")
        .single();

      if (enrollment) {
        // Already listed when the parent asked to cancel, unless it ended
        // without notice (e.g. canceled by hand in Stripe).
        if (!enrollment.cancel_at) await addAlert(event.id, enrollment.id, "canceled");

        const enrollmentWithLocation = enrollment as unknown as {
          locations?: { name?: string };
        };
        const locationName = enrollmentWithLocation.locations?.name ?? "Soccer Cubs";

        after(async () => {
          try {
            await sendOwnerNotification(
              `Subscription canceled: ${enrollment.child_name}`,
              `<p><strong>${escapeHtml(enrollment.child_name)}</strong>'s Soccer Cubs membership at <strong>${locationName}</strong> was just canceled.</p>
               <p>Parent: ${escapeHtml(enrollment.parent_name)} (${escapeHtml(enrollment.parent_email)})</p>`
            );
          } catch (err) {
            console.error("Failed to send subscription-canceled owner notification", err);
          }
        });
      }
      break;
    }

    case "customer.subscription.updated": {
      const subscription = event.data.object as Stripe.Subscription;
      const fields = enrollmentFieldsFrom(subscription);
      const { data: updated } = await db
        .from("enrollments")
        .update(fields)
        .eq("stripe_subscription_id", subscription.id)
        .neq("status", "canceled")
        .select("id")
        .maybeSingle();

      // A parent canceling just schedules the subscription to end at their
      // current period's close (cancel_at) — it doesn't delete the
      // subscription right away, so `customer.subscription.deleted` above
      // wouldn't fire until weeks later. Notify as soon as the
      // cancellation is actually requested instead of only once it's
      // fully taken effect. previousAttributes tells us this update is the
      // one that just introduced cancel_at, so this only fires once.
      const previousAttributes = event.data.previous_attributes as
        | Partial<Stripe.Subscription>
        | undefined;

      if (updated && previousAttributes) {
        if ("status" in previousAttributes && fields.status === "past_due") {
          await addAlert(event.id, updated.id, "payment_failed");
        }
        if ("pause_collection" in previousAttributes && fields.paused_until) {
          await addAlert(event.id, updated.id, "paused", fields.paused_until);
        }
        if ("cancel_at" in previousAttributes && fields.cancel_at) {
          await addAlert(event.id, updated.id, "canceled", fields.cancel_at);
        }
      }

      const justScheduledCancellation =
        subscription.cancel_at != null && previousAttributes && "cancel_at" in previousAttributes;

      if (justScheduledCancellation) {
        const { data: enrollment } = await db
          .from("enrollments")
          .select("child_name, parent_name, parent_email, locations(name)")
          .eq("stripe_subscription_id", subscription.id)
          .single();

        if (enrollment) {
          const enrollmentWithLocation = enrollment as unknown as {
            locations?: { name?: string };
          };
          const locationName = enrollmentWithLocation.locations?.name ?? "Soccer Cubs";
          const { year, month, day } = easternDateParts(new Date(subscription.cancel_at! * 1000));
          const endDateIso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

          after(async () => {
            try {
              await sendOwnerNotification(
                `Subscription canceling: ${enrollment.child_name}`,
                `<p><strong>${escapeHtml(enrollment.child_name)}</strong>'s Soccer Cubs membership at <strong>${locationName}</strong> was just canceled by the parent.</p>
                 <p>It'll stay active through <strong>${formatDate(endDateIso)}</strong>, then end.</p>
                 <p>Parent: ${escapeHtml(enrollment.parent_name)} (${escapeHtml(enrollment.parent_email)})</p>`
              );
            } catch (err) {
              console.error("Failed to send subscription-canceling owner notification", err);
            }
          });
        }
      }
      break;
    }

    default:
      break;
  }

  return Response.json({ received: true });
}
