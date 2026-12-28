import Link from "next/link";
import SubmitButton from "@/components/admin/SubmitButton";
import { requireAdmin } from "@/lib/adminAuth";
import { getEmailSettings, getTemplates } from "@/lib/parentEmails";
import type { EmailTemplate } from "@/types/database";
import { deleteTemplate, saveEmailSettings, saveTemplate } from "./actions";

export const dynamic = "force-dynamic";

const label = "block text-sm font-semibold";

function TemplateForm({ template, canDelete }: { template?: EmailTemplate; canDelete?: boolean }) {
  return (
    <>
      <form action={saveTemplate} className="mt-4 space-y-4">
        {template && <input type="hidden" name="id" value={template.id} />}
        <label className={label}>
          Name
          <input name="name" required maxLength={80} defaultValue={template?.name} className="admin-field mt-1.5" />
        </label>
        <label className={label}>
          Subject
          <input
            name="subject"
            maxLength={200}
            defaultValue={template?.subject}
            placeholder="Claude writes one each time"
            className="admin-field mt-1.5"
          />
          <span className="mt-1.5 block font-normal text-chalk/75">
            Type (School Name) and each parent sees their own child&apos;s school. Leave this empty to let Claude write it.
          </span>
        </label>
        <label className={label}>
          Greeting
          <input
            name="greeting"
            required
            maxLength={200}
            defaultValue={template?.greeting ?? "Hi Soccer Cubs Families,"}
            className="admin-field mt-1.5"
          />
        </label>
        <label className={label}>
          How Claude should write it
          <textarea name="guidance" rows={4} maxLength={3000} defaultValue={template?.guidance} className="admin-field mt-1.5" />
        </label>
        <label className={label}>
          An example in your voice
          <textarea name="example" rows={7} maxLength={8000} defaultValue={template?.example} className="admin-field mt-1.5" />
        </label>
        <label className={label}>
          Sign-off
          <textarea
            name="sign_off"
            required
            rows={3}
            maxLength={400}
            defaultValue={template?.sign_off ?? "Best,\nCoach Mateen\nSoccer Cubs"}
            className="admin-field mt-1.5"
          />
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
          <input type="checkbox" name="show_skill_block" defaultChecked={template?.show_skill_block} className="size-5" />
          Show what we&apos;re working on
        </label>
        <SubmitButton pendingText="Saving...">Save template</SubmitButton>
      </form>
      {template && canDelete && (
        <form action={deleteTemplate} className="mt-3">
          <input type="hidden" name="id" value={template.id} />
          <SubmitButton pendingText="Deleting..." className="chip">
            Delete template
          </SubmitButton>
        </form>
      )}
    </>
  );
}

export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  await requireAdmin();
  const [templates, settings, { saved }] = await Promise.all([getTemplates(), getEmailSettings(), searchParams]);

  return (
    <>
      <Link href="/admin/emails" className="mb-3 inline-flex min-h-11 items-center text-sm font-semibold text-chalk/80 hover:text-chalk">
        Back to emails
      </Link>
      <h1 className="text-3xl font-medium">Templates</h1>
      {saved && (
        <p role="status" className="mt-3 text-sm font-semibold text-sun">
          Saved.
        </p>
      )}

      <div className="mt-6 grid items-start grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="glass rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-semibold">In every email</h2>
          <form action={saveEmailSettings} className="mt-4 space-y-4">
            <label className={label}>
              What we&apos;re working on
              <textarea
                name="skill_block"
                rows={3}
                maxLength={500}
                defaultValue={settings.skill_block}
                placeholder="Weeks 1 to 8: dribbling with the inside of both feet"
                className="admin-field mt-1.5"
              />
              <span className="mt-1.5 block font-normal text-chalk/75">
                Shown in a yellow box on templates that have it switched on. Leave it empty to hide it.
              </span>
            </label>
            <label className={label}>
              Mailing address
              <input
                name="postal_address"
                maxLength={200}
                defaultValue={settings.postal_address}
                className="admin-field mt-1.5"
              />
              <span className="mt-1.5 block font-normal text-chalk/75">
                US law asks for one in promotional emails, such as a come back offer. A PO box is fine.
              </span>
            </label>
            <SubmitButton pendingText="Saving...">Save</SubmitButton>
          </form>
        </section>

        <div className="grid gap-4">
          {templates.map((t) => (
            <details key={t.id} className="glass rounded-3xl p-5 sm:p-6">
              <summary className="min-h-11 cursor-pointer py-2 text-lg font-semibold">{t.name}</summary>
              <TemplateForm template={t} canDelete={templates.length > 1} />
            </details>
          ))}
          <details className="glass rounded-3xl p-5 sm:p-6">
            <summary className="min-h-11 cursor-pointer py-2 text-lg font-semibold">Add a template</summary>
            <TemplateForm />
          </details>
        </div>
      </div>
    </>
  );
}
