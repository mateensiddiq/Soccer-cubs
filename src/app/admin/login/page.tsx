import Image from "next/image";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ADMIN_SESSION_COOKIE,
  checkAdminPassword,
  createAdminSessionToken,
} from "@/lib/adminAuth";
import { clientIp, TOO_MANY_REQUESTS, withinRateLimit } from "@/lib/rateLimit";

async function login(formData: FormData) {
  "use server";

  const password = String(formData.get("password") ?? "");

  // Per device first, then overall, so guesses spread across many
  // addresses still run out.
  const allowed =
    (await withinRateLimit("login-ip", await clientIp(), 5, 60 * 60)) &&
    (await withinRateLimit("login-all", "all", 100, 24 * 60 * 60));
  if (!allowed) redirect("/admin/login?error=limit");

  if (!checkAdminPassword(password)) {
    console.warn("Failed admin login attempt");
    // Deliberate delay on a wrong guess — with a short password, this is
    // what keeps an automated script from brute-forcing it quickly.
    await new Promise((resolve) => setTimeout(resolve, 1500));
    redirect("/admin/login?error=1");
  }

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, createAdminSessionToken(), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 90,
    path: "/",
  });

  redirect("/admin");
}

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <div className="glass w-full max-w-sm rounded-[2rem] p-8">
        <Image
          src="/images/brand/cub.png"
          alt=""
          width={88}
          height={88}
          className="mx-auto"
          priority
        />
        <h1 className="mt-4 text-center text-2xl font-medium">Welcome back, Coach</h1>

        <form action={login} className="mt-7">
          <label htmlFor="password" className="block text-sm font-semibold">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            autoFocus
            aria-describedby={error ? "login-error" : undefined}
            className="mt-2 min-h-13 w-full rounded-2xl border border-white/25 bg-night/60 px-4 text-base text-chalk"
          />
          {error && (
            <p id="login-error" role="alert" className="mt-3 text-sm font-semibold text-flare">
              {error === "limit" ? TOO_MANY_REQUESTS : "Incorrect password. Try again."}
            </p>
          )}
          <button
            type="submit"
            className="mt-5 min-h-13 w-full rounded-full bg-sun font-bold text-night transition-transform active:scale-[0.98] cursor-pointer"
          >
            Log in
          </button>
        </form>
      </div>
    </div>
  );
}
