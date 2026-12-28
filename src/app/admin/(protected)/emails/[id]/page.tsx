import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr";
import Composer from "@/components/admin/Composer";
import EmailPreview from "@/components/admin/EmailPreview";
import SubmitButton from "@/components/admin/SubmitButton";
import { requireAdmin } from "@/lib/adminAuth";
import { withSchool } from "@/lib/audience";
import { getFamilies } from "@/lib/families";
import {
  contentOf,
  EMAIL_FROM,
  EMAIL_REPLY_TO,
  getEmail,
  getEmailSettings,
  getTemplates,
  photoUrl,
  sendsForReal,
} from "@/lib/parentEmails";
import { parentEmailHtml } from "@/lib/parentEmailHtml";
import { supabaseAdmin } from "@/lib/supabase";
import type { EmailRecipient, ParentEmail } from "@/types/database";
import { duplicateEmail, retryEmail } from "../actions";

export const dynamic = "force-dynamic";
// Room for Claude to write and for a send with retries.
export const maxDuration = 60;

const STATUS_TEXT: Record<EmailRecipient["status"], string> = {
  queued: "Not sent yet",
  failed: "Didn't send",
  sent: "Sent",
  delivered: "Delivered",
  bounced: "Couldn't be delivered",
  complained: "Marked as spam, now unsubscribed",
};

async function SentEmail({ email }: { email: ParentEmail }) {
  const { data, error } = await supabaseAdmin()
    .from("email_recipients")
    .select("id, address, parent_name, school, status")
    .eq("email_id", email.id)
    .order("parent_name");
  if (error) throw new Error(error.message);
  const recipients = data as Pick<EmailRecipient, "id" | "address" | "parent_name" | "school" | "status">[];
  const count = (...statuses: EmailRecipient["status"][]) =>
    recipients.filter((r) => statuses.includes(r.status)).length;
  const waiting = count("queued", "failed");
  const sent = recipients.length - waiting;

  return (
    <>
      <p className="flex items-center gap-2 text-sm font-semibold text-sun">
        {waiting === 0 && <CheckCircle size={22} weight="fill" aria-hidden="true" />}
        Sent to {sent} {sent === 1 ? "family" : "families"}
      </p>
      <h1 className="mt-2 text-3xl font-medium wrap-anywhere">
        {withSchool(email.subject, recipients.map((r) => r.school))}
      </h1>
      <p className="mt-2 text-sm text-chalk/75">
        {new Date(email.sent_at!).toLocaleString("en-US", {
          dateStyle: "full",
          timeStyle: "short",
          timeZone: "America/New_York",
        })}
      </p>

      <div className="mt-6 grid items-start grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="grid min-w-0 grid-cols-1 gap-4">
          {waiting > 0 && (
            <section className="glass rounded-3xl p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-flare">
                {waiting} {waiting === 1 ? "family hasn't" : "families haven't"} been emailed
              </h2>
              {email.send_error && <p className="mt-2 text-sm">{email.send_error}</p>}
              <form action={retryEmail} className="mt-4">
                <input type="hidden" name="id" value={email.id} />
                <SubmitButton pendingText="Sending...">Send the rest</SubmitButton>
              </form>
            </section>
          )}
          <section className="glass rounded-3xl p-5 sm:p-6">
            <h2 className="text-lg font-semibold">
              {count("delivered")} delivered
              {count("bounced") > 0 && `, ${count("bounced")} couldn't be delivered`}
              {count("complained") > 0 && `, ${count("complained")} marked as spam`}
            </h2>
            <ul className="mt-3 max-h-[60dvh] overflow-y-auto pr-2">
              {recipients.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-4 border-b border-white/10 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="block font-semibold">{r.parent_name}</span>
                    <span className="block truncate text-chalk/70">{r.address}</span>
                  </span>
                  <span
                    className={`max-w-32 shrink-0 text-right ${
                      ["failed", "queued", "bounced", "complained"].includes(r.status)
                        ? "font-semibold text-flare"
                        : "text-chalk/80"
                    }`}
                  >
                    {STATUS_TEXT[r.status]}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <form action={duplicateEmail}>
            <input type="hidden" name="id" value={email.id} />
            <SubmitButton pendingText="Copying..." className="chip">
              Use as a new draft
            </SubmitButton>
          </form>
        </div>
        <section className="glass min-w-0 rounded-3xl p-5 sm:p-6">
          <EmailPreview html={email.html ?? ""} />
        </section>
      </div>
    </>
  );
}

export default async function EmailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  // All at once: waiting for the email first makes opening a draft twice as slow.
  const [email, { families, schools, optedOut }, templates] = await Promise.all([
    getEmail(id),
    getFamilies(),
    getTemplates(),
    getEmailSettings(),
  ]);
  if (!email) notFound();

  const back = (
    <Link href="/admin/emails" className="mb-3 inline-flex min-h-11 items-center text-sm font-semibold text-chalk/80 hover:text-chalk">
      Back to emails
    </Link>
  );
  if (email.status !== "draft") {
    return (
      <>
        {back}
        <SentEmail email={email} />
      </>
    );
  }

  const content = await contentOf(email);
  const { template_id, audience, note, subject, body, photos } = email;
  return (
    <>
      {back}
      <Composer
        id={email.id}
        initial={{ template_id, audience, note, subject, body, photos }}
        initialHtml={parentEmailHtml(content)}
        families={families}
        schools={schools}
        optedOut={optedOut}
        templates={templates.map(({ id, name }) => ({ id, name }))}
        photoBaseUrl={photoUrl("")}
        from={EMAIL_FROM}
        replyTo={EMAIL_REPLY_TO}
        practice={!sendsForReal()}
      />
    </>
  );
}
