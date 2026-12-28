import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { supabaseAdmin } from "./supabase";

const TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes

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

export function createBillingToken(stripeCustomerId: string): string {
  const payload = JSON.stringify({
    customerId: stripeCustomerId,
    exp: Date.now() + TOKEN_TTL_MS,
  });
  const encodedPayload = Buffer.from(payload).toString("base64url");
  const signature = sign(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

export function verifyBillingToken(token: string): string | null {
  const [encodedPayload, signature] = token.split(".");
  if (!encodedPayload || !signature) return null;

  const expectedSignature = sign(encodedPayload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expectedSignature);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString());
    if (typeof payload.exp !== "number" || Date.now() > payload.exp) return null;
    if (typeof payload.customerId !== "string") return null;
    return payload.customerId;
  } catch {
    return null;
  }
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
