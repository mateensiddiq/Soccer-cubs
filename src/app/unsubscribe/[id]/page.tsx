import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Container from "@/components/Container";
import { unsubscribe } from "@/lib/unsubscribe";

export const metadata: Metadata = { title: "Unsubscribe | Soccer Cubs" };

export default async function UnsubscribePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const { id } = await params;
  const { result } = await searchParams;

  async function confirm() {
    "use server";
    const done = await unsubscribe(id);
    redirect(`/unsubscribe/${encodeURIComponent(id)}?result=${done ? "done" : "invalid"}`);
  }

  return (
    <section className="py-20 sm:py-28">
      <Container>
        <div className="mx-auto max-w-lg rounded-3xl border border-brown/10 bg-white p-8 text-center shadow-soft sm:p-10">
          {result === "done" ? (
            <>
              <h1 className="font-heading text-3xl font-extrabold text-brown">You&apos;re unsubscribed</h1>
              <p className="mt-3 text-brown-soft">
                You won&apos;t get class updates anymore. Emails about your child&apos;s membership and
                payments will still arrive.
              </p>
            </>
          ) : result === "invalid" || id === "preview" ? (
            <>
              <h1 className="font-heading text-3xl font-extrabold text-brown">This link isn&apos;t active</h1>
              <p className="mt-3 text-brown-soft">
                Use the link in the email you received, or reply to it and we&apos;ll take you off the list.
              </p>
            </>
          ) : (
            <>
              <h1 className="font-heading text-3xl font-extrabold text-brown">Stop class updates?</h1>
              <p className="mt-3 text-brown-soft">
                You&apos;ll stop getting Coach Mateen&apos;s class recaps and announcements. Emails about
                your child&apos;s membership and payments will still arrive.
              </p>
              <form action={confirm} className="mt-7">
                <button
                  type="submit"
                  className="min-h-12 cursor-pointer rounded-full bg-action px-8 font-bold text-white hover:bg-action-deep"
                >
                  Unsubscribe
                </button>
              </form>
            </>
          )}
        </div>
      </Container>
    </section>
  );
}
