"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/adminAuth";
import { createAnswersToken } from "@/lib/billingToken";
import { escapeHtml, getResend } from "@/lib/email";
import { EMAIL_FROM, EMAIL_REPLY_TO, sendsForReal } from "@/lib/parentEmails";
import { siteUrl } from "@/lib/siteUrl";
import { supabaseAdmin } from "@/lib/supabase";

/** Emails each parent one private link covering all their kids with answers missing. */
export async function emailMissingAnswers(enrollmentIds: string[]) {
  await requireAdmin();
  const db = supabaseAdmin();
  const { data, error } = await db
    .from("enrollments")
    .select("id, parent_name, parent_email")
    .in("id", enrollmentIds)
    .in("status", ["active", "past_due"])
    .is("emergency_care_ok_at", null);
  if (error) throw new Error(error.message);

  const families = new Map<string, typeof data>();
  for (const kid of data) {
    const address = kid.parent_email.trim().toLowerCase();
    families.set(address, [...(families.get(address) ?? []), kid]);
  }
  if (families.size === 0) return;

  // shortcut: Resend takes 100 emails at once, split this if a school ever has more families.
  const addresses = [...families.keys()].slice(0, 100);
  let sentTo = addresses;
  if (sendsForReal()) {
    const { data: result, error: sendError } = await getResend().batch.send(
      addresses.map((to) => {
        const [first] = families.get(to)!;
        const link = `${siteUrl()}/family?token=${encodeURIComponent(createAnswersToken(first.id))}`;
        return {
          from: EMAIL_FROM,
          replyTo: EMAIL_REPLY_TO,
          to,
          subject: "Quick safety questions for Soccer Cubs",
          html: `
            <p>Hi ${escapeHtml(first.parent_name)},</p>
            <p>We've added a few safety and photo questions to our sign-up form, and we'd like your answers on file too. It takes about a minute:</p>
            <p><a href="${link}">Answer the questions</a></p>
            <p>This link is private to your family and works for 30 days. Nothing about your payments changes.</p>
            <p>Thank you!<br/>Coach Mateen<br/>Soccer Cubs</p>
          `,
        };
      }),
      { batchValidation: "permissive" }
    );
    if (sendError) throw new Error(`Resend error: ${sendError.message}`);
    const refused = new Set((result.errors ?? []).map((e) => e.index));
    sentTo = addresses.filter((_, i) => !refused.has(i));
  }

  const { error: saveError } = await db
    .from("enrollments")
    .update({ answers_requested_at: new Date().toISOString() })
    .in("id", sentTo.flatMap((to) => families.get(to)!.map((kid) => kid.id)));
  if (saveError) throw new Error(saveError.message);
  revalidatePath("/admin/roster/[locationId]", "page");
}
