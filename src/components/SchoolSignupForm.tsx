"use client";

import { useRef, useState, type ReactNode } from "react";
import type { PublicLocation, PublicSession, PublicClassGroup } from "@/lib/locations";
import { isAParent, money, SAME_PERSON, SOURCE_KEY } from "@/lib/signupTerms";
import { ChoiceField, TextField, TextareaField } from "./FormField";
import SafetyQuestions from "./SafetyQuestions";
import { Button } from "./Button";

const STEPS = ["Your cub", "Parent & safety", "Review & pay"];

type Quote = {
  label: string;
  cents: number;
  summary: string;
  agreement: string;
  termsVersion: string;
};

function ageInYears(dob: string): number | null {
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  return (Date.now() - birth.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
}

function formatDate(dateStr: string) {
  return new Date(`${dateStr}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function savedSource(): string | undefined {
  try {
    return sessionStorage.getItem(SOURCE_KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

async function post(url: string, body: object) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

export default function SchoolSignupForm({
  location,
  classGroups,
  sessions,
}: {
  location: PublicLocation;
  classGroups: PublicClassGroup[];
  sessions: PublicSession[];
}) {
  const form = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [quote, setQuote] = useState<Quote | null>(null);
  const [tooYoung, setTooYoung] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const group = classGroups.find((g) => g.id === answers.classGroupId);

  function show(next: number) {
    setError(null);
    setStep(next);
    form.current?.scrollIntoView({ block: "start" });
  }

  async function loadQuote(session: string | undefined) {
    const { ok, data } = await post("/api/signup/quote", { locationId: location.id, session });
    if (!ok) throw new Error(data.error ?? "Could not load pricing.");
    setQuote(data);
  }

  async function next(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    // Every step stays on the page, so check only the one they can see.
    const visible = form.current!.querySelector<HTMLFieldSetElement>(`[data-step="${step}"]`)!;
    const fields = [...visible.querySelectorAll<HTMLInputElement>("input, textarea")];
    if (!fields.every((field) => field.reportValidity())) return;

    const values = Object.fromEntries(new FormData(form.current!)) as Record<string, string>;
    setAnswers(values);
    setError(null);
    if (step === 0) return show(1);

    if (
      isAParent({ name: values.emergency1Name, phone: values.emergency1Phone }, [
        { name: values.parentName, phone: values.parentPhone },
        { name: values.parent2Name, phone: values.parent2Phone },
      ])
    ) {
      return setError(SAME_PERSON);
    }

    setLoading(true);
    try {
      if (step === 1) {
        await loadQuote(values.session);
        show(2);
      } else {
        const { ok, data } = await post("/api/signup/checkout", {
          ...values,
          locationId: location.id,
          source: savedSource(),
          summary: quote!.summary,
          agreement: quote!.agreement,
          termsVersion: quote!.termsVersion,
        });
        if (ok) {
          window.location.href = data.url;
          return; // Keep the button busy until the payment page opens.
        }
        if (data.changed) {
          await loadQuote(values.session);
          // They haven't agreed to the new words yet.
          form.current!.querySelector<HTMLInputElement>("[name=agreed]")!.checked = false;
        }
        setError(data.error ?? "Could not start checkout.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
    setLoading(false);
  }

  return (
    <form
      ref={form}
      noValidate
      onSubmit={next}
      className="scroll-mt-28 bg-white rounded-[2rem] border border-brown/10 shadow-soft p-6 sm:p-10"
    >
      <Progress step={step} />

      <fieldset data-step="0" hidden={step !== 0} className="mt-6 min-w-0 space-y-5">
        {location.pricing_mode === "sessions" && (
          <Choices title={`${location.name} runs in sessions. Pick one, or pay once for all that are left.`}>
            {sessions.map((s) => (
              <ChoiceField key={s.id} type="radio" name="session" value={s.id} required>
                <Choice
                  title={s.name}
                  detail={`${formatDate(s.start_date)} – ${formatDate(s.end_date)}, ${s.class_count} classes`}
                />
              </ChoiceField>
            ))}
            {location.has_full_year_option && (
              <ChoiceField type="radio" name="session" value="all" required>
                <Choice
                  title="Remaining Sessions"
                  detail={`Pay once now to cover the remaining ${sessions.length} sessions.`}
                />
              </ChoiceField>
            )}
          </Choices>
        )}
        {classGroups.length === 1 && (
          <input type="hidden" name="classGroupId" value={classGroups[0].id} />
        )}
        {classGroups.length > 1 && (
          <Choices title="Which class time?">
            {classGroups.map((g) => (
              <ChoiceField key={g.id} type="radio" name="classGroupId" value={g.id} required>
                <Choice title={g.label} detail={g.time_range ?? ""} />
              </ChoiceField>
            ))}
          </Choices>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id="childFirstName" name="childFirstName" label="Child's first name" required maxLength={200} autoComplete="off" />
          <TextField id="childLastName" name="childLastName" label="Child's last name" required maxLength={200} autoComplete="off" />
        </div>
        <TextField
          id="childDob"
          name="childDob"
          type="date"
          label="Child's date of birth"
          required
          onChange={(e) => {
            const age = ageInYears(e.target.value);
            setTooYoung(age !== null && age < 1.5);
          }}
        />
        {tooYoung && (
          <p className="text-sm font-semibold text-orange-dark bg-yellow-soft rounded-xl px-3 py-2">
            Just a heads up: Soccer Cubs is designed for ages 2 and up. Reach out on our{" "}
            <a href="/contact" className="underline">contact page</a> if you have questions about fit.
          </p>
        )}
        <TextField id="childAddress" name="childAddress" label="Home address" required maxLength={200} autoComplete="street-address" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="col-span-2 sm:col-span-1">
            <TextField id="childCity" name="childCity" label="City" required maxLength={200} autoComplete="address-level2" />
          </div>
          <TextField id="childState" name="childState" label="State" required maxLength={200} autoComplete="address-level1" />
          <TextField id="childZip" name="childZip" label="Zip" required maxLength={200} autoComplete="postal-code" inputMode="numeric" />
        </div>
        <TextareaField id="notes" name="notes" rows={2} maxLength={5000} label="Anything else we should know? (optional)" />
      </fieldset>

      <fieldset data-step="1" hidden={step !== 1} className="mt-6 min-w-0 space-y-6">
        <Group title="You">
          <TextField id="parentName" name="parentName" label="Your name" required maxLength={200} autoComplete="name" />
          <TextField id="parentEmail" name="parentEmail" type="email" label="Email" required maxLength={200} autoComplete="email" />
          <TextField id="parentPhone" name="parentPhone" type="tel" label="Phone" required maxLength={200} autoComplete="tel" />
          <Extra title="Add a second parent">
            <TextField id="parent2Name" name="parent2Name" label="Second parent's name" maxLength={200} autoComplete="off" />
            <TextField id="parent2Phone" name="parent2Phone" type="tel" label="Second parent's phone" maxLength={200} autoComplete="off" />
          </Extra>
        </Group>
        <Group title="Emergency contact (someone other than a parent)">
          <TextField id="emergency1Name" name="emergency1Name" label="Their name" required maxLength={200} autoComplete="off" />
          <TextField id="emergency1Phone" name="emergency1Phone" type="tel" label="Their phone" required maxLength={200} autoComplete="off" />
          <Extra title="Add another emergency contact">
            <TextField id="emergency2Name" name="emergency2Name" label="Their name" maxLength={200} autoComplete="off" />
            <TextField id="emergency2Phone" name="emergency2Phone" type="tel" label="Their phone" maxLength={200} autoComplete="off" />
          </Extra>
        </Group>
        <Group title="Safety and photos">
          <SafetyQuestions />
        </Group>
        <TextField id="referredBy" name="referredBy" label="Who referred you? (optional)" maxLength={200} autoComplete="off" />
      </fieldset>

      <fieldset data-step="2" hidden={step !== 2} className="mt-6 min-w-0 space-y-5">
        {quote && (
          <>
            <div className="rounded-2xl border border-brown/20 bg-cream p-5 text-sm space-y-1.5 wrap-anywhere">
              <p><strong>Child:</strong> {answers.childFirstName} {answers.childLastName}</p>
              <p>
                <strong>Class:</strong>{" "}
                {[quote.label, location.class_day, group?.time_range].filter(Boolean).join(", ")}
              </p>
              <p><strong>Parent:</strong> {answers.parentName}, {answers.parentEmail}, {answers.parentPhone}</p>
            </div>
            <div className="rounded-3xl bg-yellow-soft p-6 ring-2 ring-action/40">
              <p className="font-heading font-extrabold text-4xl text-brown">{money(quote.cents)}</p>
              <p className="mt-2 text-lg font-semibold leading-relaxed text-brown wrap-anywhere">{quote.summary}</p>
            </div>
            <ChoiceField type="checkbox" name="agreed" required>
              <Agreement text={quote.agreement} />
            </ChoiceField>
            <p className="text-sm text-brown-soft">
              Have a promo code? You can add it on the next page, where you pay securely with Stripe.
            </p>
          </>
        )}
      </fieldset>

      <p role="alert" className="mt-5 text-sm font-semibold text-orange-dark empty:hidden">{error}</p>

      <div className="mt-5 flex gap-3">
        {step > 0 && (
          <Button type="button" variant="outline" className="min-h-13" disabled={loading} onClick={() => show(step - 1)}>
            Back
          </Button>
        )}
        <Button type="submit" className="min-h-13 flex-1" disabled={loading}>
          {loading ? "One moment…" : step === 2 ? "Continue to payment" : "Next"}
        </Button>
      </div>
    </form>
  );
}

/** The agreed words, with "Terms" as a link. */
function Agreement({ text }: { text: string }) {
  const [before, after] = text.split("Terms");
  return (
    <>
      {before}
      <a href="/terms" target="_blank" rel="noopener" className="font-bold text-action underline underline-offset-4">
        Terms
      </a>
      {after}
    </>
  );
}

function Choices({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-bold text-brown">{title}</legend>
      <div className="space-y-3">{children}</div>
    </fieldset>
  );
}

function Choice({ title, detail }: { title: string; detail: string }) {
  return (
    <>
      <span className="block font-heading font-bold">{title}</span>
      <span className="block text-sm text-brown-soft">{detail}</span>
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-4">
      <h3 className="font-heading font-bold text-lg text-brown">{title}</h3>
      {children}
    </div>
  );
}

function Extra({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details>
      <summary className="flex min-h-11 cursor-pointer items-center font-bold text-action underline underline-offset-4">
        {title} (optional)
      </summary>
      <div className="mt-2 space-y-4">{children}</div>
    </details>
  );
}

function Progress({ step }: { step: number }) {
  return (
    <div>
      <p className="font-heading font-bold text-brown" aria-live="polite">
        Step {step + 1} of {STEPS.length}: {STEPS[step]}
      </p>
      <div className="mt-3 flex gap-2" aria-hidden="true">
        {STEPS.map((name, i) => (
          <div key={name} className={`h-2 flex-1 rounded-full ${i <= step ? "bg-action" : "bg-brown/10"}`} />
        ))}
      </div>
    </div>
  );
}
