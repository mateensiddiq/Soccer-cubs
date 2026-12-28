import "server-only";
import { supabaseAdmin } from "./supabase";
import type { EmailRecipient, ParentEmail } from "@/types/database";

export type EmailSummary = Pick<
  ParentEmail,
  "id" | "status" | "subject" | "note" | "updated_at" | "sent_at"
> & { families: number; delivered: number; problems: number };

export async function listEmails(status: "draft" | "sent", limit: number): Promise<EmailSummary[]> {
  const { data, error } = await supabaseAdmin()
    .from("emails")
    .select(
      "id, status, subject, note, updated_at, sent_at, email_recipients(status)"
    )
    .in("status", status === "draft" ? ["draft"] : ["sending", "sent"])
    .order(status === "draft" ? "updated_at" : "sent_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Couldn't load emails: ${error.message}`);
  return data.map(({ email_recipients, ...email }) => {
    const statuses = (email_recipients as Pick<EmailRecipient, "status">[]).map((r) => r.status);
    return {
      ...email,
      families: statuses.length,
      delivered: statuses.filter((s) => s === "delivered").length,
      problems: statuses.filter((s) => s !== "sent" && s !== "delivered").length,
    };
  });
}
