import Link from "next/link";
import SentRow from "@/components/admin/SentRow";
import SubmitButton from "@/components/admin/SubmitButton";
import { requireAdmin } from "@/lib/adminAuth";
import { listEmails } from "@/lib/emailList";
import { newDraft } from "./actions";

export const dynamic = "force-dynamic";

export default async function EmailsPage() {
  await requireAdmin();
  const [drafts, sent] = await Promise.all([listEmails("draft", 20), listEmails("sent", 100)]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-medium">Emails</h1>
        <div className="flex gap-3">
          <Link href="/admin/templates" className="chip min-h-12!">
            Templates
          </Link>
          <form action={newDraft}>
            <SubmitButton pendingText="Opening...">New email</SubmitButton>
          </form>
        </div>
      </div>

      <div className="mt-6 grid items-start grid-cols-1 gap-4 lg:grid-cols-2">
        {drafts.length > 0 && (
          <section className="glass rounded-3xl p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-semibold">Drafts</h2>
            <ul className="space-y-2">
              {drafts.map((d) => (
                <li key={d.id}>
                  <Link href={`/admin/emails/${d.id}`} className="glass-row block rounded-2xl px-4 py-3">
                    <span className="block truncate font-semibold">{d.subject || d.note || "Blank draft"}</span>
                    <span className="mt-0.5 block text-sm text-chalk/75">
                      Edited{" "}
                      {new Date(d.updated_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        timeZone: "America/New_York",
                      })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="glass rounded-3xl p-5 sm:p-6">
          <h2 className="mb-4 text-lg font-semibold">Sent</h2>
          {sent.length === 0 ? (
            <p className="text-sm text-chalk/80">Emails you send will be listed here, with who received them.</p>
          ) : (
            <ul className="space-y-2">
              {sent.map((e) => (
                <li key={e.id}>
                  <SentRow email={e} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
