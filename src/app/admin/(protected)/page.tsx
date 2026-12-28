import Link from "next/link";
import { Suspense } from "react";
import { Check, EnvelopeSimple, Phone } from "@phosphor-icons/react/dist/ssr";
import SentRow from "@/components/admin/SentRow";
import SubmitButton from "@/components/admin/SubmitButton";
import { requireAdmin } from "@/lib/adminAuth";
import { getHomeData, getMonthRevenue, type HomeAlert, type HomeClass } from "@/lib/adminHome";
import { listEmails } from "@/lib/emailList";
import { markAlertHandled } from "./actions";
import { newDraft } from "./emails/actions";

export const dynamic = "force-dynamic";

const EASTERN = "America/New_York";
const card = "glass rounded-3xl p-5 sm:p-6";
const cardTitle = "text-base font-semibold text-chalk/90";
const bigNumber = "text-6xl font-extralight tracking-tight";

function dayName(iso: string, options: Intl.DateTimeFormatOptions) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
}

function easternDate(timestamp: string) {
  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: EASTERN,
  });
}

function minutesNow() {
  const [h, m] = new Date()
    .toLocaleTimeString("en-GB", { timeZone: EASTERN, hour: "2-digit", minute: "2-digit" })
    .split(":")
    .map(Number);
  return h * 60 + m;
}

function clock(minutes: number) {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

function dollars(cents: number) {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 ? 2 : 0,
  });
}

function headline(classes: HomeClass[], isToday: boolean, classDate: string, next?: HomeClass) {
  if (classes.length === 0) return "No classes coming up.";
  const first = classes[0];
  const when = (c: HomeClass) => (c.startsAt === null ? "" : ` at ${clock(c.startsAt)}`);
  if (!isToday) {
    return `No classes today. ${first.school} is next, ${dayName(classDate, { weekday: "long" })}${when(first)}.`;
  }
  if (!next) return "That's every class done for today.";
  return `${next.school} is up next${when(next)}.`;
}

const ALERT_TEXT: Record<HomeAlert["kind"], (date: string | null) => string> = {
  canceled: (date) => (date ? `Cancelled, ends ${date}` : "Cancelled"),
  paused: (date) => `Paused until ${date}`,
  payment_failed: () => "Payment didn't go through",
};

async function Revenue() {
  const revenue = await getMonthRevenue().catch((err) => {
    console.error("Failed to load revenue", err);
    return null;
  });
  if (!revenue) {
    return (
      <p className="mt-4 text-sm text-chalk/80">
        Stripe didn&apos;t answer. Reload the page to try again.
      </p>
    );
  }

  const { paid, refunds, fees, schools, kept } = revenue;
  const rows: [string, number][] = [
    ["Parents paid", paid],
    ["Refunds", -refunds],
    ["Stripe fees", -fees],
    ...schools.map((s): [string, number] => [`Owed to ${s.school}`, -s.cents]),
  ];
  return (
    <>
      <p className={`mt-4 ${bigNumber}`}>{dollars(Math.round(kept / 100) * 100)}</p>
      <p className="mt-3 text-sm text-chalk/75">Yours after Stripe fees and what you owe schools.</p>
      <dl className="mt-4 space-y-1.5 text-sm">
        {rows
          .filter(([label, cents]) => label === "Parents paid" || cents !== 0)
          .map(([label, cents]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className="text-chalk/75">{label}</dt>
              <dd>{dollars(cents)}</dd>
            </div>
          ))}
      </dl>
    </>
  );
}

export default async function AdminHomePage() {
  await requireAdmin();
  const [{ today, classDate, classes, alerts, enrollment }, recent] = await Promise.all([
    getHomeData(),
    listEmails("sent", 3),
  ]);

  const isToday = classDate === today;
  const now = minutesNow();
  const next = isToday
    ? classes.find((c) => c.endsAt === null || c.endsAt > now)
    : classes[0];
  const most = Math.max(1, ...enrollment.schools.map((s) => s.kids));
  const monthName = dayName(today, { month: "long" });

  return (
    <>
      <p className="text-sm font-medium text-chalk/80">
        {dayName(today, { weekday: "long", month: "long", day: "numeric" })}
      </p>
      <h1 className="mt-1 max-w-2xl text-3xl font-medium leading-tight sm:text-4xl">
        {headline(classes, isToday, classDate, next)}
      </h1>
      <form action={newDraft} className="mt-5">
        <SubmitButton pendingText="Opening...">New email</SubmitButton>
      </form>
      {process.env.SUPABASE_SERVICE_ROLE_KEY?.startsWith("eyJ") && (
        <p className="glass-row mt-5 rounded-2xl px-4 py-3 text-sm">
          The site is still using the old Supabase key, which stops working in early 2027.
        </p>
      )}

      <div className="mt-7 grid grid-cols-1 gap-4 lg:grid-cols-12 lg:grid-rows-[auto_auto_auto_1fr]">
        <section className={`${card} lg:col-span-7`}>
          <h2 className={cardTitle}>
            {isToday
              ? "Today's classes"
              : `Classes on ${dayName(classDate, { weekday: "long", month: "long", day: "numeric" })}`}
          </h2>
          <ul className="mt-4 space-y-2">
            {classes.map((c) => {
              const isNext = c === next;
              return (
                <li key={c.groupId}>
                  <Link
                    href={`/admin/roster/${c.schoolId}`}
                    className={`flex min-h-16 items-center gap-4 rounded-2xl px-4 py-3 ${
                      isNext
                        ? "bg-chalk text-night transition-transform active:scale-[0.985]"
                        : `glass-row ${isToday && c.endsAt !== null && c.endsAt <= now ? "text-chalk/65" : ""}`
                    }`}
                  >
                    <span className="w-19 shrink-0 text-sm font-semibold">
                      {c.startsAt === null ? "No time" : clock(c.startsAt)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-snug">{c.school}</span>
                      <span className="block text-sm opacity-80">{c.label}</span>
                    </span>
                    <span className="shrink-0 text-right text-sm">
                      <span className="block text-2xl font-light leading-none">{c.kids}</span>
                      {c.kids === 1 ? "kid" : "kids"}
                    </span>
                  </Link>
                </li>
              );
            })}
            {classes.length === 0 && (
              <li className="text-sm text-chalk/80">
                Classes show here once a school has a class day and time saved.
              </li>
            )}
          </ul>
        </section>

        <section className={`${card} lg:col-span-5 lg:col-start-8 lg:row-span-4 lg:row-start-1 lg:self-start`}>
          <h2 className={cardTitle}>
            Follow up{alerts.length > 0 && ` (${alerts.length})`}
          </h2>
          {alerts.length === 0 && (
            <p className="mt-4 text-chalk/80">
              Nobody to chase. Cancellations, pauses and failed payments will show here.
            </p>
          )}
          <ul className="mt-2 divide-y divide-white/10">
            {alerts.map((a) => (
              <li key={a.id} className="py-4 last:pb-0">
                <p className={`text-sm font-semibold ${a.kind === "paused" ? "text-sun" : "text-flare"}`}>
                  {ALERT_TEXT[a.kind](a.effective_at && easternDate(a.effective_at))}
                </p>
                <Link
                  href={`/admin/roster/${a.enrollments.location_id}/${a.enrollments.id}`}
                  className="-mb-2 flex min-h-11 items-center font-semibold underline-offset-4 hover:underline"
                >
                  {a.enrollments.child_name}
                </Link>
                <p className="text-sm text-chalk/75">
                  {a.enrollments.parent_name}, {a.enrollments.locations?.name}. {easternDate(a.created_at)}
                </p>
                <div className="mt-1 -mx-3 flex flex-wrap">
                  {a.enrollments.parent_phone && (
                    <a
                      href={`tel:${a.enrollments.parent_phone}`}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold hover:bg-white/10"
                    >
                      <Phone size={18} aria-hidden="true" /> Call
                    </a>
                  )}
                  <a
                    href={`mailto:${a.enrollments.parent_email}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold hover:bg-white/10"
                  >
                    <EnvelopeSimple size={18} aria-hidden="true" /> Email
                  </a>
                  <form action={markAlertHandled}>
                    <input type="hidden" name="id" value={a.id} />
                    <SubmitButton
                      pendingText="Handled"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-chalk/85 transition-colors hover:bg-white/10 disabled:text-sun cursor-pointer"
                    >
                      <Check size={18} weight="bold" aria-hidden="true" />
                      Mark handled
                    </SubmitButton>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className={`${card} lg:col-span-7`}>
          <h2 className={cardTitle}>Active kids</h2>
          <div className="mt-4 sm:flex sm:items-end sm:gap-10">
            <div className="shrink-0">
              <p className={`${bigNumber} text-sun`}>{enrollment.total}</p>
              <p className="mt-3 text-sm text-chalk/75 sm:max-w-44">
                {enrollment.joined} joined and {enrollment.left} left in {monthName}.
                {enrollment.paused > 0 && ` ${enrollment.paused} paused.`}
              </p>
            </div>
            <ul className="mt-6 flex-1 space-y-2 sm:mt-0">
              {enrollment.schools.map((s) => (
                <li key={s.id}>
                  <Link href={`/admin/roster/${s.id}`} className="group block rounded-lg py-1.5">
                    <span className="flex justify-between gap-4 text-sm">
                      <span className="group-hover:underline underline-offset-4">{s.name}</span>
                      <span className="font-semibold">{s.kids}</span>
                    </span>
                    <span className="mt-1.5 block h-2 rounded-full bg-white/12" aria-hidden="true">
                      <span
                        className="block h-full rounded-full bg-chalk"
                        style={{ width: `${(s.kids / most) * 100}%` }}
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={`${card} lg:col-span-7 lg:self-start`}>
          <h2 className={cardTitle}>Revenue in {monthName}</h2>
          <Suspense fallback={<div className="skeleton mt-4 h-15 w-44 rounded-2xl" />}>
            <Revenue />
          </Suspense>
        </section>

        {recent.length > 0 && (
          <section className={`${card} lg:col-span-7 lg:self-start`}>
            <h2 className={cardTitle}>Recent emails</h2>
            <ul className="mt-4 space-y-2">
              {recent.map((e) => (
                <li key={e.id}>
                  <SentRow email={e} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
