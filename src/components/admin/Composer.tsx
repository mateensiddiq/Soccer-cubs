"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { PaperPlaneTilt, Sparkle, Trash } from "@phosphor-icons/react";
import {
  deleteDraft,
  removePhoto,
  saveDraft,
  sendEmail,
  sendTest,
  writeWithClaude,
  type DraftFields,
} from "@/app/admin/(protected)/emails/actions";
import { hasSchoolName, recipientsOf, schoolFor, withSchool, type Family } from "@/lib/audience";
import type { SchoolChoice } from "@/lib/families";
import AudiencePicker from "./AudiencePicker";
import EmailPreview from "./EmailPreview";
import PhotoPicker from "./PhotoPicker";

const card = "glass rounded-3xl p-5 sm:p-6";
const cardTitle = "mb-4 text-lg font-semibold";

type Busy = "write" | "shorter" | "more fun" | "test" | "send" | null;

export default function Composer({
  id,
  initial,
  initialHtml,
  families,
  schools,
  optedOut,
  templates,
  photoBaseUrl,
  from,
  replyTo,
  practice,
}: {
  id: string;
  initial: DraftFields;
  initialHtml: string;
  families: Family[];
  schools: SchoolChoice[];
  optedOut: number;
  templates: { id: string; name: string }[];
  photoBaseUrl: string;
  from: string;
  replyTo: string;
  practice: boolean;
}) {
  const [draft, setDraft] = useState(initial);
  const [html, setHtml] = useState(initialHtml);
  const [saved, setSaved] = useState<"saved" | "saving" | "failed">("saved");
  const [uploading, setUploading] = useState(0);
  const [busy, setBusy] = useState<Busy>(null);
  const [message, setMessage] = useState<{ text: string; bad?: boolean; kind: Busy } | null>(null);
  const latest = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const unsaved = useRef(false);
  const saving = useRef(Promise.resolve(true));
  const dialog = useRef<HTMLDialogElement>(null);
  const running = useRef(false);
  const writing = busy === "write" || busy === "shorter" || busy === "more fun";
  const words = useRef<HTMLElement>(null);

  const recipients = recipientsOf(families, draft.audience);
  const count = recipients.length;
  const subjects = [
    ...new Set(recipients.map((f) => withSchool(draft.subject, [schoolFor(f, draft.audience, schools)]))),
  ].join("\n");
  const familiesText = `${count} ${count === 1 ? "family" : "families"}`;
  const written = Boolean(draft.subject.trim() || draft.body.trim());

  function save(): Promise<boolean> {
    clearTimeout(timer.current);
    // Nothing new, but an earlier save may still be on its way.
    if (!unsaved.current) return saving.current;
    unsaved.current = false;
    saving.current = saveDraft(id, latest.current).then(
      (result) => {
        setHtml(result.html);
        if (!unsaved.current) setSaved("saved");
        return true;
      },
      (err) => {
        console.error(err);
        unsaved.current = true;
        setSaved("failed");
        return false;
      }
    );
    return saving.current;
  }

  function change(patch: Partial<DraftFields>) {
    latest.current = { ...latest.current, ...patch };
    setDraft(latest.current);
    unsaved.current = true;
    setSaved("saving");
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 700);
  }

  // Switching apps mid-sentence shouldn't lose the last few words.
  const saveIfHidden = useEffectEvent(() => {
    if (document.visibilityState === "hidden") void save();
  });
  useEffect(() => {
    const onHide = () => saveIfHidden();
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  async function run(kind: Exclude<Busy, null>, task: () => Promise<void>) {
    // Two quick taps can both land before the buttons turn off.
    if (running.current) return;
    running.current = true;
    setBusy(kind);
    setMessage(null);
    try {
      if (!(await save())) {
        setMessage({ text: "Your changes didn't save. Check your connection and try again.", bad: true, kind });
        return;
      }
      await task();
    } catch (err) {
      console.error(err);
      setMessage({ text: "Something went wrong. Check your connection and try again.", bad: true, kind });
    } finally {
      running.current = false;
      setBusy(null);
    }
  }

  const write = (request?: "shorter" | "more fun") =>
    run(request ?? "write", async () => {
      const result = await writeWithClaude(id, request);
      if ("error" in result) setMessage({ text: result.error, bad: true, kind: request ?? "write" });
      else {
        change(result);
        words.current?.scrollIntoView({ block: "start" });
      }
    });

  const test = () =>
    run("test", async () => {
      const { error } = await sendTest(id);
      setMessage({ kind: "test", ...(error ? { text: error, bad: true } : { text: "Test sent. Check your own inbox." }) });
    });

  const send = () =>
    run("send", async () => {
      const { error } = await sendEmail(id, count);
      dialog.current?.close();
      if (error) setMessage({ text: error, bad: true, kind: "send" });
      else window.scrollTo({ top: 0 });
    });

  const notice = (...kinds: Busy[]) =>
    message &&
    kinds.includes(message.kind) && (
      <p
        role={message.bad ? "alert" : "status"}
        className={`mb-4 text-sm font-semibold ${message.bad ? "text-flare" : "text-sun"}`}
      >
        {message.text}
      </p>
    );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h1 className="text-3xl font-medium">New email</h1>
        <p role="status" className={`text-sm ${saved === "failed" ? "font-semibold text-flare" : "text-chalk/75"}`}>
          {saved === "saved" ? "Draft saved" : saved === "saving" ? "Saving..." : "Not saved"}
        </p>
      </div>
      {practice && (
        <p className="glass-row mt-4 rounded-2xl px-4 py-3 text-sm">
          Practice copy: Send shows you how it works, but no parent gets an email.
        </p>
      )}

      <div className="mt-6 grid items-start grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <section className={card}>
            <h2 className={cardTitle}>
              Going to <span className="text-sun">{familiesText}</span>
            </h2>
            <AudiencePicker
              families={families}
              schools={schools}
              optedOut={optedOut}
              audience={draft.audience}
              onChange={(audience) => change({ audience })}
            />
          </section>

          <section className={card}>
            <h2 className={cardTitle}>
              <label htmlFor="note">What happened in class?</label>
            </h2>
            <textarea
              id="note"
              rows={5}
              maxLength={5000}
              value={draft.note}
              onChange={(e) => change({ note: e.target.value })}
              placeholder="Worked on dribbling with the inside foot, played red light green light, kids loved the tunnel game"
              className="admin-field"
            />
            <label className="mt-4 block text-sm font-semibold">
              Template
              <select
                value={draft.template_id ?? templates[0]?.id ?? ""}
                onChange={(e) => change({ template_id: e.target.value })}
                className="admin-field mt-1.5 min-h-12"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <h3 className="mt-6 mb-3 text-sm font-semibold">Photos</h3>
            <PhotoPicker
              emailId={id}
              baseUrl={photoBaseUrl}
              photos={draft.photos}
              uploading={uploading}
              setUploading={setUploading}
              onAdd={(path) => change({ photos: [...latest.current.photos, path] })}
              onReorder={(photos) => change({ photos })}
              onRemove={(path) => {
                change({ photos: latest.current.photos.filter((p) => p !== path) });
                removePhoto(id, path).catch(console.error);
              }}
            />
            <div className="mt-6">{notice("write")}</div>
            <button
              type="button"
              className="btn-sun w-full"
              disabled={busy !== null || !draft.note.trim()}
              onClick={() => write()}
            >
              <Sparkle size={20} weight="fill" aria-hidden="true" />
              {busy === "write" ? "Writing..." : written ? "Write it again" : "Write the email"}
            </button>
            {written && (
              <p className="mt-2 text-center text-sm text-chalk/75">
                Writing it again replaces the subject and message.
              </p>
            )}
          </section>

          <section ref={words} className={`${card} scroll-mt-4`} aria-busy={writing}>
            <h2 className={cardTitle}>Edit the words</h2>
            <label className="block text-sm font-semibold">
              Subject
              <input
                value={draft.subject}
                readOnly={writing}
                maxLength={200}
                onChange={(e) => change({ subject: e.target.value })}
                className="admin-field mt-1.5 min-h-12"
              />
            </label>
            {hasSchoolName(draft.subject) && (
              <p className="mt-2 text-sm text-chalk/75">Each parent sees their own child&apos;s school here.</p>
            )}
            <label className="mt-4 block text-sm font-semibold">
              Message
              <textarea
                rows={12}
                maxLength={10000}
                value={draft.body}
                readOnly={writing}
                onChange={(e) => change({ body: e.target.value })}
                className="admin-field mt-1.5"
              />
            </label>
            <p className="mt-2 text-sm text-chalk/75">
              The greeting and sign-off come from the template. Leave a blank line between paragraphs.
            </p>
            <div className="mt-4">{notice("shorter", "more fun")}</div>
            <div className="flex flex-wrap gap-2">
              {(["shorter", "more fun"] as const).map((request) => (
                <button
                  key={request}
                  type="button"
                  className="chip"
                  disabled={busy !== null || !draft.body.trim()}
                  onClick={() => write(request)}
                >
                  {busy === request ? "Rewriting..." : request === "shorter" ? "Make it shorter" : "Make it more fun"}
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-4 lg:sticky lg:top-6">
          <section className={card}>
            <h2 className={cardTitle}>What parents will see</h2>
            <EmailPreview html={html} />
          </section>
          <section className={card}>
            {notice("test", "send")}
            {uploading > 0 && <p role="status" className="mb-4 text-sm">You can send once your photos finish uploading.</p>}
            <div className="flex flex-wrap gap-3">
              <button type="button" className="chip min-h-12! flex-1 justify-center" disabled={busy !== null || uploading > 0 || !written} onClick={test}>
                {busy === "test" ? "Sending..." : "Test to me"}
              </button>
              <button
                type="button"
                className="btn-sun flex-1"
                disabled={busy !== null || uploading > 0 || !draft.subject.trim() || !draft.body.trim() || count === 0}
                onClick={() => dialog.current?.showModal()}
              >
                <PaperPlaneTilt size={20} weight="fill" aria-hidden="true" />
                Send
              </button>
            </div>
          </section>
        </div>
      </div>

      <form
        action={deleteDraft}
        className="mt-6"
        onSubmit={(e) => {
          if (!window.confirm("Delete this draft? You can't get it back.")) e.preventDefault();
          else {
            clearTimeout(timer.current);
            unsaved.current = false;
          }
        }}
      >
        <input type="hidden" name="id" value={id} />
        <button type="submit" className="chip">
          <Trash size={18} aria-hidden="true" /> Delete draft
        </button>
      </form>

      <dialog
        ref={dialog}
        aria-labelledby="confirm-title"
        className="glass m-auto w-[min(28rem,calc(100vw-2rem))] rounded-3xl p-6 text-chalk"
      >
        <h2 id="confirm-title" className="text-2xl font-medium">
          Send to {familiesText}?
        </h2>
        <dl className="mt-5 space-y-3 text-sm">
          {[
            ["Subject", subjects],
            ["From", from],
            ["Replies go to", replyTo],
          ].map(([term, value]) => (
            <div key={term}>
              <dt className="text-chalk/75">{term}</dt>
              <dd className="font-semibold whitespace-pre-line wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-chalk/75">
          Each family gets their own email and can&apos;t see anyone else. You&apos;ll get a copy too. You can&apos;t undo this.
        </p>
        <div className="mt-6 flex gap-3">
          <button type="button" className="chip min-h-12! flex-1 justify-center" disabled={busy !== null} onClick={() => dialog.current?.close()}>
            Not yet
          </button>
          <button type="button" className="btn-sun flex-1" disabled={busy !== null} onClick={send}>
            {busy === "send" ? "Sending..." : `Send to ${count}`}
          </button>
        </div>
      </dialog>
    </>
  );
}
