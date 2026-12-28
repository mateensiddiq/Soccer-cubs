"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/adminAuth";
import { ALL_ACTIVE } from "@/lib/audience";
import {
  contentOf,
  deliverEmail,
  getEmail,
  getEmailSettings,
  getTemplates,
  PHOTO_BUCKET,
  queueEmail,
  sendTestEmail,
} from "@/lib/parentEmails";
import { parentEmailHtml } from "@/lib/parentEmailHtml";
import { TOO_MANY_REQUESTS, withinRateLimit } from "@/lib/rateLimit";
import { supabaseAdmin } from "@/lib/supabase";
import { WriteEmailError, writeEmail } from "@/lib/writeEmail";
import type { ParentEmail } from "@/types/database";

const uuid = z.string().uuid();
const addresses = z.array(z.string().max(200)).max(1000);
const draftSchema = z.object({
  template_id: uuid.nullable(),
  audience: z.object({
    statuses: z.array(z.enum(["active", "paused", "later", "past"])),
    classes: z.array(uuid).max(200),
    picked: addresses,
    excluded: addresses,
  }),
  note: z.string().max(5000),
  subject: z.string().max(200),
  body: z.string().max(10000),
  photos: z.array(z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/)).max(10),
});
export type DraftFields = z.infer<typeof draftSchema>;

const HOUR = 60 * 60;
const ownerLimit = (name: string, max: number) => withinRateLimit(name, "admin", max, HOUR);

async function loadDraft(id: string): Promise<ParentEmail> {
  const email = await getEmail(uuid.parse(id));
  if (email?.status !== "draft") throw new Error("This email isn't a draft.");
  return email;
}

export async function newDraft() {
  await requireAdmin();
  const db = supabaseAdmin();
  const templates = await getTemplates();
  const start = { template_id: templates[0]?.id ?? null, audience: ALL_ACTIVE };
  // Reuse an untouched draft so blank ones don't pile up, but not who it was going to.
  const { data: blank, error: blankError } = await db
    .from("emails")
    .update(start)
    .eq("status", "draft")
    .eq("note", "")
    .eq("subject", "")
    .eq("body", "")
    .eq("photos", "{}")
    .select("id");
  if (blankError) throw new Error(blankError.message);
  if (blank[0]) redirect(`/admin/emails/${blank[0].id}`);

  const { data, error } = await db.from("emails").insert(start).select("id").single();
  if (error) throw new Error(error.message);
  redirect(`/admin/emails/${data.id}`);
}

/** Copies the words and who it went to. Photos stay with the original class. */
export async function duplicateEmail(formData: FormData) {
  await requireAdmin();
  const email = await getEmail(uuid.parse(formData.get("id")));
  if (!email) throw new Error("Email not found.");
  const { template_id, audience, note, subject, body } = email;
  const { data, error } = await supabaseAdmin()
    .from("emails")
    .insert({ template_id, audience, note, subject, body })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  redirect(`/admin/emails/${data.id}`);
}

export async function deleteDraft(formData: FormData) {
  await requireAdmin();
  const email = await loadDraft(String(formData.get("id")));
  const db = supabaseAdmin();
  const { error } = await db.from("emails").delete().eq("id", email.id).eq("status", "draft");
  if (error) throw new Error(error.message);
  if (email.photos.length > 0) await db.storage.from(PHOTO_BUCKET).remove(email.photos);
  redirect("/admin/emails");
}

/** Saves the draft and returns the email exactly as parents will see it. */
export async function saveDraft(id: string, fields: DraftFields): Promise<{ html: string }> {
  await requireAdmin();
  const draft = draftSchema.parse(fields);
  const { data, error } = await supabaseAdmin()
    .from("emails")
    .update({ ...draft, updated_at: new Date().toISOString() })
    .eq("id", uuid.parse(id))
    .eq("status", "draft")
    .select("*");
  if (error) throw new Error(error.message);
  if (data.length === 0) throw new Error("This email isn't a draft.");
  return { html: parentEmailHtml(await contentOf(data[0] as ParentEmail)) };
}

export async function removePhoto(id: string, path: string) {
  await requireAdmin();
  const email = await loadDraft(id);
  if (!path.startsWith(`${email.id}/`)) throw new Error("Not this email's photo.");
  await supabaseAdmin().storage.from(PHOTO_BUCKET).remove([path]);
}

export async function writeWithClaude(
  id: string,
  change?: "shorter" | "more fun"
): Promise<{ subject: string; body: string } | { error: string }> {
  await requireAdmin();
  const email = await loadDraft(id);
  if (!change && !email.note.trim()) return { error: "Add a quick note about class first." };
  if (!(await ownerLimit("write-email", 40))) return { error: TOO_MANY_REQUESTS };

  const [templates, settings] = await Promise.all([getTemplates(), getEmailSettings()]);
  const template = templates.find((t) => t.id === email.template_id) ?? templates[0];
  if (!template) return { error: "Add a template first." };
  try {
    const written = await writeEmail({
      note: email.note,
      template,
      skillBlock: template.show_skill_block ? settings.skill_block : "",
      photoCount: email.photos.length,
      change: change && {
        request: change === "shorter" ? "make it noticeably shorter" : "make it more playful and fun",
        subject: email.subject,
        body: email.body,
      },
    });
    // A template with its own subject keeps it, or whatever he changed it to.
    const subject = template.subject && ((change && email.subject) || template.subject);
    return { ...written, subject: subject || written.subject };
  } catch (err) {
    if (err instanceof WriteEmailError) return { error: err.message };
    throw err;
  }
}

function unfinished(email: ParentEmail): string | null {
  if (!email.subject.trim()) return "Add a subject first.";
  if (!email.body.trim()) return "The email is empty. Write it first.";
  return null;
}

export async function sendTest(id: string): Promise<{ error?: string }> {
  await requireAdmin();
  const email = await loadDraft(id);
  const problem = unfinished(email);
  if (problem) return { error: problem };
  if (!(await ownerLimit("test-email", 20))) return { error: TOO_MANY_REQUESTS };
  try {
    await sendTestEmail(email);
    return {};
  } catch (err) {
    console.error("Test email failed", err);
    return { error: `The test didn't send: ${err instanceof Error ? err.message : "unknown problem"}` };
  }
}

export async function sendEmail(id: string, expected: number): Promise<{ error?: string }> {
  await requireAdmin();
  const email = await getEmail(uuid.parse(id));
  if (!email) return { error: "This email no longer exists." };
  const problem = unfinished(email);
  if (problem) return { error: problem };
  if (!(await ownerLimit("send-email", 10))) return { error: TOO_MANY_REQUESTS };

  const queueProblem = await queueEmail(email, z.number().int().parse(expected));
  if (queueProblem) return { error: queueProblem };
  await deliverEmail(id);
  revalidatePath("/admin", "layout");
  return {};
}

export async function retryEmail(formData: FormData) {
  await requireAdmin();
  const id = uuid.parse(formData.get("id"));
  if (await ownerLimit("send-email", 10)) await deliverEmail(id);
  revalidatePath("/admin", "layout");
}
