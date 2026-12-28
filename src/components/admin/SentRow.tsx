import Link from "next/link";
import type { EmailSummary } from "@/lib/emailList";

export default function SentRow({ email }: { email: EmailSummary }) {
  const date = new Date(email.sent_at!).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "America/New_York",
  });
  return (
    <Link href={`/admin/emails/${email.id}`} className="glass-row block rounded-2xl px-4 py-3">
      <span className="block font-semibold wrap-anywhere">{email.subject}</span>
      <span className="mt-0.5 block text-sm text-chalk/75">
        {date}, {email.families} {email.families === 1 ? "family" : "families"}
        {email.delivered > 0 && `, ${email.delivered} delivered`}
        {email.problems > 0 && <span className="font-semibold text-flare">, {email.problems} not delivered</span>}
      </span>
    </Link>
  );
}
