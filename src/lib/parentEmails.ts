import "server-only";
import { cache } from "react";
import { recipientsOf, schoolFor, withSchool } from "./audience";
import { getOwnerEmail, getResend } from "./email";
import { getFamilies } from "./families";
import {
  parentEmailHtml,
  parentEmailText,
  UNSUBSCRIBE_PLACEHOLDER,
  type EmailContent,
} from "./parentEmailHtml";
import { planBatches, type PlanRow } from "./sendPlan";
import { siteUrl } from "./siteUrl";
import { supabaseAdmin } from "./supabase";
import type { EmailRecipient, EmailTemplate, ParentEmail } from "@/types/database";

export const EMAIL_FROM =
  process.env.EMAIL_PARENT_FROM || "Coach Mateen <coachmateen@joinsoccercubs.com>";
export const EMAIL_REPLY_TO = process.env.EMAIL_REPLY_TO || "joinsoccercubs@gmail.com";
export const PHOTO_BUCKET = "email-photos";

/** Off the live site, nothing is ever sent to parents (RESEND_BASE_URL means a fake Resend). */
export function sendsForReal(): boolean {
  return process.env.VERCEL_ENV === "production" || Boolean(process.env.RESEND_BASE_URL);
}

export async function getEmail(id: string): Promise<ParentEmail | null> {
  const { data, error } = await supabaseAdmin().from("emails").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data as ParentEmail | null;
}

// Cached for one page load, where more than one part of the page needs it.
export const getTemplates = cache(async (): Promise<EmailTemplate[]> => {
  const { data, error } = await supabaseAdmin().from("email_templates").select("*").order("created_at").order("name");
  if (error) throw new Error(error.message);
  return data as EmailTemplate[];
});

export const getEmailSettings = cache(async (): Promise<{ skill_block: string; postal_address: string }> => {
  const { data, error } = await supabaseAdmin().from("admin_settings").select("key, value");
  if (error) throw new Error(error.message);
  return { skill_block: "", postal_address: "", ...Object.fromEntries(data.map((s) => [s.key, s.value])) };
});

export function photoUrl(path: string): string {
  return `${process.env.SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${path}`;
}

export async function contentOf(email: ParentEmail): Promise<EmailContent> {
  const [templates, settings] = await Promise.all([getTemplates(), getEmailSettings()]);
  const template = templates.find((t) => t.id === email.template_id) ?? templates[0];
  return {
    greeting: template?.greeting ?? "Hi Soccer Cubs Families,",
    signOff: template?.sign_off ?? "Best,\nCoach Mateen\nSoccer Cubs",
    body: email.body,
    photoUrls: email.photos.map(photoUrl),
    skillBlock: template?.show_skill_block ? settings.skill_block : "",
    postalAddress: settings.postal_address,
  };
}

function message(to: string, subject: string, html: string, text: string, linkId: string) {
  const link = `${siteUrl()}/unsubscribe/${linkId}`;
  return {
    from: EMAIL_FROM,
    to,
    replyTo: EMAIL_REPLY_TO,
    subject,
    html: html.replaceAll(UNSUBSCRIBE_PLACEHOLDER, link),
    text: text.replaceAll(UNSUBSCRIBE_PLACEHOLDER, link),
    headers: {
      "List-Unsubscribe": `<${siteUrl()}/api/unsubscribe/${linkId}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

/** One copy, only ever to the owner's own inbox. */
export async function sendTestEmail(email: ParentEmail): Promise<void> {
  const [content, { families, schools }] = await Promise.all([contentOf(email), getFamilies()]);
  // Shows the subject the first parent on the list would get.
  const [first] = recipientsOf(families, email.audience);
  const school = first ? schoolFor(first, email.audience, schools) : schools[0].name;
  const subject = `[Test] ${withSchool(email.subject, [school])}`;
  const { error } = await getResend().emails.send(
    message(getOwnerEmail(), subject, parentEmailHtml(content), parentEmailText(content), "preview")
  );
  if (error) throw new Error(error.message);
}

/** His own copy of what parents got. It isn't a family, so it's left out of the history. */
async function sendOwnerCopy(email: ParentEmail, text: string, schools: string[]): Promise<void> {
  if (!sendsForReal()) return;
  const { error } = await getResend().emails.send(
    message(getOwnerEmail(), withSchool(email.subject, schools), email.html!, text, "preview"),
    { idempotencyKey: `owner-copy/${email.id}` }
  );
  // Parents already have theirs, so this must not look like the send failed.
  if (error) console.error("Owner's copy failed", error.message);
}

/** Locks the draft in and queues one row per parent. Returns a problem to show, or null. */
export async function queueEmail(email: ParentEmail, expected: number): Promise<string | null> {
  const [{ families, schools }, content] = await Promise.all([getFamilies(), contentOf(email)]);
  const recipients = recipientsOf(families, email.audience);
  if (recipients.length === 0) return "Nobody is selected. Choose who it goes to first.";
  if (recipients.length !== expected) {
    return `The list just changed to ${recipients.length} families. Reload the page and check it before sending.`;
  }

  const db = supabaseAdmin();
  // Only one tap can move it out of draft, so a double tap can't send twice.
  const { data: claimed, error } = await db
    .from("emails")
    .update({
      status: "sending",
      html: parentEmailHtml(content),
      sent_at: new Date().toISOString(),
    })
    .eq("id", email.id)
    .eq("status", "draft")
    .select("id");
  if (error) throw new Error(error.message);
  if (claimed.length === 0) return "This email has already been sent.";

  const { error: insertError } = await db
    .from("email_recipients")
    .insert(
      recipients.map((f) => ({
        email_id: email.id,
        address: f.email,
        parent_name: f.parent,
        school: schoolFor(f, email.audience, schools),
      }))
    );
  if (insertError) {
    await db.from("emails").update({ status: "draft", html: null, sent_at: null }).eq("id", email.id);
    throw new Error(insertError.message);
  }
  return null;
}

/** Sends to everyone still waiting. Safe to run again after a failure. */
export async function deliverEmail(id: string): Promise<void> {
  const db = supabaseAdmin();
  const email = await getEmail(id);
  if (!email?.html) throw new Error("Email not found.");
  const [recipients, optouts] = await Promise.all([
    db.from("email_recipients").select("id, address, school, status, batch_key").eq("email_id", id).order("id"),
    db.from("email_optouts").select("address"),
  ]);
  const loadError = recipients.error ?? optouts.error;
  if (loadError) throw new Error(loadError.message);

  // Someone may have unsubscribed since this was first sent.
  const optedOut = new Set(optouts.data!.map((o) => o.address as string));
  const rows = recipients.data as PlanRow[];
  const gone = rows.filter((r) => optedOut.has(r.address) && WAITING.includes(r.status)).map((r) => r.id);
  if (gone.length > 0) {
    const { error } = await db.from("email_recipients").delete().in("id", gone).in("status", WAITING);
    if (error) throw new Error(error.message);
  }

  const { alreadySent, batches } = planBatches(rows.filter((r) => !gone.includes(r.id)));
  await mark(alreadySent, { status: "sent" });

  const text = parentEmailText(await contentOf(email));
  let problem: string | null = null;
  let anySent = false;
  for (const { key, rows: batch } of batches) {
    const ids = batch.map((r) => r.id);
    if (problem) {
      await mark(ids, { status: "failed" });
      continue;
    }
    // Saved before sending, so a retry can use the same key even if this run dies.
    await mark(ids, { batch_key: key });
    const result = await sendBatch(email, text, key, batch);
    problem = result.problem;
    anySent ||= result.accepted;
    // Only a refused address gets a new key next time: Resend may have taken the others.
    await mark(result.refused, { status: "failed", batch_key: null });
    await mark(
      ids.filter((rowId) => !result.refused.includes(rowId)),
      { status: result.accepted ? "sent" : "failed" }
    );
  }

  const { error: doneError } = await db
    .from("emails")
    .update({ status: "sent", send_error: problem })
    .eq("id", id);
  if (doneError) throw new Error(doneError.message);
  if (anySent) await sendOwnerCopy(email, text, rows.map((r) => r.school));
}

const WAITING: EmailRecipient["status"][] = ["queued", "failed"];

async function mark(ids: string[], values: Partial<Pick<EmailRecipient, "status" | "batch_key">>) {
  if (ids.length === 0) return;
  const { error } = await supabaseAdmin()
    .from("email_recipients")
    .update({ ...values, updated_at: new Date().toISOString() })
    .in("id", ids)
    // A delivery report can arrive first; don't overwrite it.
    .in("status", WAITING);
  if (error) throw new Error(error.message);
}

async function sendBatch(
  email: ParentEmail,
  text: string,
  idempotencyKey: string,
  batch: PlanRow[]
): Promise<{ accepted: boolean; refused: string[]; problem: string | null }> {
  if (!sendsForReal()) return { accepted: true, refused: [], problem: null };

  const payload = batch.map((r) => ({
    ...message(r.address, withSchool(email.subject, [r.school]), email.html!, text, r.id),
    tags: [{ name: "recipient", value: r.id }],
  }));

  for (let attempt = 1; ; attempt++) {
    const { data, error } = await getResend().batch.send(payload, {
      idempotencyKey,
      batchValidation: "permissive",
    });
    if (!error) {
      const errors = data.errors ?? [];
      return {
        accepted: true,
        refused: errors.map((e) => batch[e.index].id),
        problem: errors.length > 0 ? `Resend refused ${errors.length}: ${errors[0].message}` : null,
      };
    }
    // This key was already used, so an earlier try did go out.
    if (error.name === "invalid_idempotent_request") return { accepted: true, refused: [], problem: null };

    console.error("Resend batch failed", error.name, error.message);
    const temporary =
      error.name === "rate_limit_exceeded" ||
      error.name === "concurrent_idempotent_requests" ||
      !error.statusCode ||
      error.statusCode >= 500;
    if (!temporary || attempt === 3) {
      const quota = error.name === "daily_quota_exceeded" || error.name === "monthly_quota_exceeded";
      return {
        accepted: false,
        refused: [],
        problem: quota
          ? "You've reached Resend's sending limit. Wait until it resets, then try the rest again."
          : error.message,
      };
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
  }
}
