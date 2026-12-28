import "server-only";
import { supabaseAdmin } from "./supabase";
import type Stripe from "stripe";
import { getStripe } from "./stripe";
import { SCHOOL_RATES, sessionsPaidFor, sumRevenue, type MoneyLine, type SchoolShare } from "./revenue";
import { classesOn, type ClassSlot } from "./classDays";
import { easternDateParts, easternMidnight } from "./easternTime";
import { currentAndUpcomingSessions, isEnrollmentOnRoster, todayEasternIso } from "./sessionRoster";
import type { Alert, PricingMode } from "@/types/database";

export type HomeAlert = Pick<Alert, "id" | "kind" | "effective_at" | "created_at"> & {
  enrollments: {
    id: string;
    location_id: string;
    child_name: string;
    parent_name: string;
    parent_email: string;
    parent_phone: string | null;
    locations: { name: string } | null;
  };
};

export type HomeClass = ClassSlot & { kids: number };

function monthStart(): Date {
  const { year, month } = easternDateParts(new Date());
  return new Date(easternMidnight(year, month, 1) * 1000);
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function getHomeData() {
  const db = supabaseAdmin();
  const [locations, groups, sessions, enrollments, alerts] = await Promise.all([
    db
      .from("locations")
      .select("id, name, class_day, pricing_mode")
      .eq("active", true)
      .order("display_order"),
    db
      .from("class_groups")
      .select("id, location_id, label, time_range")
      .eq("active", true)
      .order("display_order"),
    db.from("sessions").select("id, location_id, name, start_date, end_date, display_order"),
    db
      .from("enrollments")
      .select(
        "location_id, class_group_id, session_id, is_full_year, status, created_at, paused_until, canceled_at"
      )
      .neq("status", "pending"),
    db
      .from("alerts")
      .select(
        "id, kind, effective_at, created_at, enrollments(id, location_id, child_name, parent_name, parent_email, parent_phone, locations(name))"
      )
      .is("handled_at", null)
      .order("created_at", { ascending: false }),
  ]);
  // Never show a half-loaded roster as if it were the real numbers.
  const error =
    locations.error ?? groups.error ?? sessions.error ?? enrollments.error ?? alerts.error;
  if (error) throw new Error(`Couldn't load the admin home screen: ${error.message}`);

  const schools = (locations.data ?? []) as {
    id: string;
    name: string;
    class_day: string | null;
    pricing_mode: PricingMode;
  }[];
  const now = new Date();
  const today = todayEasternIso(now);

  const currentSession = new Map(
    schools.map((s) => [
      s.id,
      currentAndUpcomingSessions((sessions.data ?? []).filter((x) => x.location_id === s.id))[0]?.id,
    ])
  );
  const active = (enrollments.data ?? []).filter((e) => {
    if (e.status === "canceled") return false;
    const school = schools.find((s) => s.id === e.location_id);
    if (school?.pricing_mode !== "sessions") return true;
    const session = currentSession.get(e.location_id);
    return isEnrollmentOnRoster(e, new Set(session ? [session] : []));
  });
  const isPaused = (e: { paused_until: string | null }) =>
    e.paused_until !== null && new Date(e.paused_until) > now;

  // The next day with a class, looking far enough ahead to cross any break.
  let classDate = today;
  let slots: ClassSlot[] = [];
  for (let i = 0; i < 60 && slots.length === 0; i++) {
    classDate = addDays(today, i);
    slots = classesOn(classDate, schools, groups.data ?? [], sessions.data ?? []);
  }
  const groupCount = (schoolId: string) =>
    (groups.data ?? []).filter((g) => g.location_id === schoolId).length;
  const classes: HomeClass[] = slots.map((slot) => ({
    ...slot,
    kids: active.filter(
      (e) =>
        !isPaused(e) &&
        e.location_id === slot.schoolId &&
        // Schools with one class don't always record which group a kid is in.
        (e.class_group_id === slot.groupId || groupCount(slot.schoolId) === 1)
    ).length,
  }));

  const since = monthStart();
  return {
    today,
    classDate,
    classes,
    alerts: (alerts.data ?? []) as unknown as HomeAlert[],
    enrollment: {
      total: active.length,
      paused: active.filter(isPaused).length,
      joined: active.filter((e) => new Date(e.created_at) >= since).length,
      left: (enrollments.data ?? []).filter(
        (e) => e.canceled_at !== null && new Date(e.canceled_at) >= since
      ).length,
      schools: schools.map((s) => ({
        id: s.id,
        name: s.name,
        kids: active.filter((e) => e.location_id === s.id).length,
      })),
    },
  };
}

/** Each paying family's Stripe customer, with what their school is owed. */
async function schoolShares(): Promise<Map<string, SchoolShare>> {
  const db = supabaseAdmin();
  const [enrollments, sessions] = await Promise.all([
    db
      .from("enrollments")
      .select("stripe_customer_id, location_id, is_full_year, created_at, locations(name)")
      .not("stripe_customer_id", "is", null),
    db.from("sessions").select("location_id, end_date"),
  ]);
  const error = enrollments.error ?? sessions.error;
  if (error) throw new Error(`Couldn't load school shares: ${error.message}`);

  const shares = new Map<string, SchoolShare>();
  for (const e of enrollments.data ?? []) {
    const school = (e.locations as unknown as { name: string }).name;
    const rate = SCHOOL_RATES[school];
    if (!rate) continue;
    if ("percent" in rate) {
      shares.set(e.stripe_customer_id, { school, percent: rate.percent });
      continue;
    }
    const count = sessionsPaidFor(
      e.is_full_year,
      todayEasternIso(new Date(e.created_at)),
      (sessions.data ?? []).filter((s) => s.location_id === e.location_id)
    );
    shares.set(e.stripe_customer_id, { school, cents: rate.perSessionCents * count });
  }
  return shares;
}

/** This calendar month's Stripe money, after fees and what the schools are owed. */
export async function getMonthRevenue() {
  const lines: MoneyLine[] = [];
  const [shares] = await Promise.all([
    schoolShares(),
    (async () => {
      for await (const t of getStripe().balanceTransactions.list({
        created: { gte: Math.floor(monthStart().getTime() / 1000) },
        limit: 100,
        expand: ["data.source.charge"],
      })) {
        // The payment itself, or the payment that a refund or dispute is about.
        const source = t.source as Stripe.Charge | { charge?: Stripe.Charge } | null;
        const charge =
          source && "charge" in source ? source.charge : (source as Stripe.Charge | null);
        const customer = charge?.customer ?? null;
        lines.push({
          type: t.type,
          amount: t.amount,
          fee: t.fee,
          customer: typeof customer === "string" ? customer : (customer?.id ?? null),
          chargeAmount: charge?.amount ?? null,
        });
      }
    })(),
  ]);
  return sumRevenue(lines, shares);
}
