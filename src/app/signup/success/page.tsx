import type { Metadata } from "next";
import { z } from "zod";
import { CheckCircle } from "@phosphor-icons/react/dist/ssr";
import Container from "@/components/Container";
import { ButtonLink } from "@/components/Button";
import { supabaseAdmin } from "@/lib/supabase";

export const metadata: Metadata = {
  title: "You're Signed Up! | Soccer Cubs",
};

// The address only names a class time, never a family, so it's safe to share.
async function getClass(id: string | undefined) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const { data } = await supabaseAdmin()
    .from("class_groups")
    .select("time_range, locations(name, class_day)")
    .eq("id", id)
    .maybeSingle();
  return data as unknown as {
    time_range: string | null;
    locations: { name: string; class_day: string | null };
  } | null;
}

export default async function SignupSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ class?: string }>;
}) {
  const classTime = await getClass((await searchParams).class);
  const when = [classTime?.locations.class_day, classTime?.time_range].filter(Boolean).join(", ");

  return (
    <section className="py-24 sm:py-32">
      <Container className="max-w-lg text-center">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-soft text-green-deep">
          <CheckCircle size={48} weight="fill" aria-hidden="true" />
        </span>
        <h1 className="rise mt-6 font-heading font-extrabold text-4xl text-brown">
          You&apos;re on the team!
        </h1>
        {classTime && when && (
          <div className="mt-6 rounded-3xl bg-yellow-soft p-6 text-brown">
            <p className="font-semibold">Class at {classTime.locations.name}</p>
            <p className="mt-1 font-heading font-extrabold text-2xl">{when}</p>
          </div>
        )}
        <p className="mt-6 text-lg text-brown-soft leading-relaxed">
          Thanks for signing up for Soccer Cubs! Check your email for your confirmation.
        </p>
        <div className="mt-9">
          <ButtonLink href="/" variant="primary">
            Back to Home
          </ButtonLink>
        </div>
      </Container>
    </section>
  );
}
