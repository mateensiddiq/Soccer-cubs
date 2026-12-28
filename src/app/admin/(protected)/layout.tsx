import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AdminNav from "@/components/admin/AdminNav";
import { ADMIN_SESSION_COOKIE, requireAdmin } from "@/lib/adminAuth";

async function logout() {
  "use server";
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_SESSION_COOKIE);
  redirect("/admin/login");
}

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();

  return (
    <>
      <AdminNav />
      <div className="mx-auto max-w-6xl pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(1.5rem,env(safe-area-inset-top))] pb-32 md:pl-[calc(7rem+max(1rem,env(safe-area-inset-left)))] md:pr-[max(2rem,env(safe-area-inset-right))] md:pt-10 md:pb-12">
        {children}
        <form action={logout} className="mt-10 text-center md:text-left">
          <button
            type="submit"
            className="min-h-11 rounded-full px-4 text-sm font-semibold text-chalk/70 hover:text-chalk cursor-pointer"
          >
            Log out
          </button>
        </form>
      </div>
    </>
  );
}
