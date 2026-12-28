import { z } from "zod";
import { getResend } from "@/lib/email";
import { supabaseAdmin } from "@/lib/supabase";
import { unsubscribe } from "@/lib/unsubscribe";
import type { EmailRecipient } from "@/types/database";

type Status = EmailRecipient["status"];

const NEW_STATUS: Record<string, Status> = {
  "email.delivered": "delivered",
  "email.bounced": "bounced",
  "email.failed": "bounced",
  "email.suppressed": "bounced",
  "email.complained": "complained",
};
// Reports can arrive out of order, so a status only ever moves forward.
const ORDER: Status[] = ["queued", "failed", "sent", "delivered", "bounced", "complained"];

export async function POST(request: Request) {
  const webhookSecret = process.env.RESEND_WEBHOOK_SECRET;
  if (!webhookSecret) return Response.json({ error: "Not set up." }, { status: 500 });

  let event;
  try {
    event = getResend().webhooks.verify({
      payload: await request.text(),
      headers: {
        id: request.headers.get("svix-id") ?? "",
        timestamp: request.headers.get("svix-timestamp") ?? "",
        signature: request.headers.get("svix-signature") ?? "",
      },
      webhookSecret,
    });
  } catch {
    return Response.json({ error: "Invalid signature." }, { status: 400 });
  }

  const status = NEW_STATUS[event.type];
  const tags = "tags" in event.data ? event.data.tags : undefined;
  const recipient = z.string().uuid().safeParse(tags?.recipient);
  // Welcome and billing emails carry no tag and aren't tracked here.
  if (!status || !recipient.success) return Response.json({ received: true });

  // First, so that if it fails Resend reports it again.
  if (status === "complained") await unsubscribe(recipient.data);

  const { error } = await supabaseAdmin()
    .from("email_recipients")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", recipient.data)
    .in("status", ORDER.slice(0, ORDER.indexOf(status)));
  if (error) return Response.json({ error: "Try again." }, { status: 500 });

  return Response.json({ received: true });
}
