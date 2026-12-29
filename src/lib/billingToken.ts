import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "./supabase";

const TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes
const ANSWERS_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function getSecret() {
  const secret = process.env.BILLING_LINK_SECRET;
  if (!secret) {
    throw new Error("Missing BILLING_LINK_SECRET environment variable.");
  }
  return secret;
}

function sign(payload: string) {
  return createHmac("sha256", getSecret()).update(payload).digest("base64url");
}

function seal(data: object, ttlMs: number): string {
  const payload = JSON.stringify({ ...data, exp: Date.now() + ttlMs });
  const encodedPayload = Buffer.from(payload).toString("base64url");
  return `${encodedPayload}.${sign(encodedPayload)}`;
}

function open(token: string): Record<string, unknown> | null {
  const [encodedPayload, signature] = token.split(".");
  if (!encodedPayload || !signature) return null;

  const a = Buffer.from(signature);
  const b = Buffer.from(sign(encodedPayload));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString());
    return typeof payload.exp === "number" && Date.now() <= payload.exp ? payload : null;
  } catch {
    return null;
  }
}

export function createBillingToken(stripeCustomerId: string): string {
  return seal({ customerId: stripeCustomerId }, TOKEN_TTL_MS);
}

export function verifyBillingToken(token: string): string | null {
  const customerId = open(token)?.customerId;
  return typeof customerId === "string" ? customerId : null;
}

// Emailed to families who joined before we asked about allergies, consent and
// photos. The different field name means it can never open the billing page.
export function createAnswersToken(enrollmentId: string): string {
  return seal({ answersFor: enrollmentId }, ANSWERS_TTL_MS);
}

/** The family's kids who still need answers, or null for a bad or expired link. */
export async function kidsNeedingAnswers(
  token: string
): Promise<{ id: string; child_name: string }[] | null> {
  const enrollmentId = open(token)?.answersFor;
  if (typeof enrollmentId !== "string") return null;
  const db = supabaseAdmin();
  const { data: own, error } = await db
    .from("enrollments")
    .select("parent_email")
    .eq("id", enrollmentId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!own) return null;
  const { data, error: kidsError } = await db
    .from("enrollments")
    .select("id, child_name")
    .ilike("parent_email", exactIlike(own.parent_email))
    .in("status", ["active", "past_due"])
    .is("emergency_care_ok_at", null)
    .order("child_name");
  if (kidsError) throw new Error(kidsError.message);
  return data;
}

/** Matches an email regardless of capitals, without `_` acting as a wildcard. */
export function exactIlike(email: string): string {
  return email.replace(/[\\%_]/g, "\\$&");
}

// Each kid's signup can create its own Stripe customer for the same parent.
// The emailed link proves they own that email, so it covers every customer
// under it; otherwise siblings signed up separately can't be frozen or cancelled.
export async function verifyBillingTokenCustomers(token: string): Promise<string[] | null> {
  const customerId = verifyBillingToken(token);
  if (!customerId) return null;
  const db = supabaseAdmin();
  const { data: own } = await db
    .from("enrollments")
    .select("parent_email")
    .eq("stripe_customer_id", customerId)
    .limit(1)
    .maybeSingle();
  if (!own?.parent_email) return [customerId];
  const { data } = await db
    .from("enrollments")
    .select("stripe_customer_id")
    .ilike("parent_email", exactIlike(own.parent_email))
    .not("stripe_customer_id", "is", null);
  return [...new Set([customerId, ...(data ?? []).map((r) => r.stripe_customer_id as string)])];
}
