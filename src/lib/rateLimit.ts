import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { supabaseAdmin } from "./supabase";

export const TOO_MANY_REQUESTS = "Too many attempts. Please wait a bit and try again.";

/** Counts one attempt and returns false once `max` per window is exceeded. */
export async function withinRateLimit(
  name: string,
  identifier: string,
  max: number,
  windowSeconds: number
): Promise<boolean> {
  // Hashed so the table never holds raw emails or IP addresses.
  const key = `${name}:${createHash("sha256").update(identifier).digest("hex")}`;
  const { data, error } = await supabaseAdmin().rpc("hit_rate_limit", {
    p_key: key,
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    // Allow on failure so a database hiccup can't block sign-ups or login.
    console.error("Rate limit check failed", error.message);
    return true;
  }
  return data === true;
}

export async function clientIp(): Promise<string> {
  // Vercel overwrites this header, so visitors can't spoof it in production.
  return (await headers()).get("x-real-ip") ?? "unknown";
}
