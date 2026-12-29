import type { Metadata } from "next";
import Container from "@/components/Container";
import PageHero from "@/components/PageHero";
import SafetyQuestions from "@/components/SafetyQuestions";
import { Button } from "@/components/Button";
import { kidsNeedingAnswers } from "@/lib/billingToken";
import { saveAnswers } from "./actions";

export const metadata: Metadata = { title: "Safety Questions | Soccer Cubs" };

export default async function FamilyPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { token, error } = await searchParams;
  const kids = token ? await kidsNeedingAnswers(token) : null;

  if (!token || !kids) {
    return (
      <PageHero
        title="This link has expired"
        subtitle="Email joinsoccercubs@gmail.com and we'll send you a new one."
      />
    );
  }
  if (kids.length === 0) {
    return (
      <PageHero
        title="You're all set, thank you!"
        subtitle="We have your answers. If anything changes, email joinsoccercubs@gmail.com."
      />
    );
  }

  return (
    <div>
      <PageHero
        title="A few safety questions"
        subtitle="We've added these since you signed up. It takes about a minute, and nothing about your payments changes."
      />
      <section className="py-12">
        <Container className="max-w-xl space-y-8">
          {error && (
            <p role="alert" className="font-semibold text-orange-dark">
              Something was missing. Please fill in the allergies box and tick both boxes.
            </p>
          )}
          {kids.map((kid) => (
            <form
              key={kid.id}
              action={saveAnswers.bind(null, token, kid.id)}
              className="rounded-[2rem] border border-brown/10 bg-white p-6 shadow-soft sm:p-10"
            >
              <h2 className="mb-5 font-heading text-2xl font-extrabold text-brown wrap-anywhere">
                {kid.child_name}
              </h2>
              <SafetyQuestions idPrefix={`${kid.id}-`} />
              <Button type="submit" className="mt-6 min-h-13 w-full">
                Save answers
              </Button>
            </form>
          ))}
        </Container>
      </section>
    </div>
  );
}
