import "server-only";

// Never build links from request headers: a forged Origin header would put an
// attacker's address inside the billing link we email to a parent.
export function siteUrl(): string {
  if (process.env.VERCEL_ENV === "production") return "https://www.joinsoccercubs.com";
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}
