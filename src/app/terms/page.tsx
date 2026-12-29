// Have a Virginia attorney review.
import type { Metadata } from "next";
import LegalPage, { type LegalSectionData } from "@/components/LegalPage";
import { TERMS_VERSION } from "@/lib/signupTerms";

export const metadata: Metadata = {
  title: "Terms of Service | Soccer Cubs",
  description:
    "The terms for using the Soccer Cubs website and enrolling your child: classes, monthly billing, canceling, refunds, safety, photos, and more.",
};

const SECTIONS: LegalSectionData[] = [
  {
    id: "about",
    title: "Who we are",
    body: (
      <p>
        Soccer Cubs LLC is a Virginia company that runs soccer classes for
        children ages 2 and up at partner daycares across Northern Virginia.
        You can reach us at{" "}
        <a href="mailto:joinsoccercubs@gmail.com">joinsoccercubs@gmail.com</a>.
      </p>
    ),
  },
  {
    id: "who-can-enroll",
    title: "Who can enroll",
    body: (
      <>
        <p>
          You must be a parent or legal guardian, at least 18 years old, with
          the authority to enroll your child. You agree that the information
          you give us is accurate and that you&apos;ll keep it up to date,
          especially your contact details, emergency contacts, and any
          allergy or health information.
        </p>
      </>
    ),
  },
  {
    id: "classes",
    title: "Classes and scheduling",
    body: (
      <>
        <p>
          Classes take place at your child&apos;s daycare on the day and time
          shown for that location when you sign up. Children are generally
          grouped by age, with 2 and 3-year-olds together and 4 and 5-year-olds
          together, and we may mix ages when skill levels are close.
        </p>
        <ul>
          <li>
            <strong>Summer.</strong> We run classes through the summer as long
            as enough children are enrolled at that location to hold one.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "missed-classes",
    title: "Missed classes, school closures, and weather",
    body: (
      <ul>
        <li>
          <strong>Bad weather.</strong> If it&apos;s raining or too cold to
          play outside, we&apos;ll move class indoors whenever the school
          can accommodate it. When that isn&apos;t possible, we&apos;ll make
          up the class later that same week or the following week on a
          different day.
        </li>
        <li>
          <strong>If we miss a class.</strong> If we&apos;re ever unable to
          come to your school for a scheduled class, we&apos;ll offer a
          makeup class.
        </li>
        <li>
          <strong>If your child misses a class.</strong> Missed classes are
          the family&apos;s responsibility. We can&apos;t offer makeups for
          absences due to illness, vacation, or other reasons.
        </li>
      </ul>
    ),
  },
  {
    id: "monthly-billing",
    title: "Monthly subscription and automatic renewal",
    body: (
      <>
        <p>
          At most locations, enrolling starts a monthly subscription of $100
          per child. <strong>This payment repeats every month.</strong> We
          charge $100 when you sign up, then $100 on the same day every month,
          automatically, until you cancel. For example, if you sign up on the
          10th, you&apos;re charged on the 10th of every month. If a month is
          too short to have your day, you&apos;re charged on its last day.
        </p>
        <p>
          Payments are charged through Stripe to the payment method you give
          us. Billing runs year-round and is not paused for holidays. If a new
          location has a later first payment date, we show it before you sign
          up and you won&apos;t be charged before then.
        </p>
        <p>
          Families who joined before December 28, 2026 keep their current
          billing date, the 1st of the month.
        </p>
      </>
    ),
  },
  {
    id: "session-payments",
    title: "Session and full-year payments",
    body: (
      <p>
        Some locations run in sessions with set dates instead of a monthly
        subscription. There you can pay for one session or, where offered, for
        all the sessions that are left. These are one-time payments for the
        dates and number of classes shown at sign-up. They do not renew
        automatically, and you&apos;ll need to enroll again for later sessions.
      </p>
    ),
  },
  {
    id: "canceling",
    title: "Canceling",
    body: (
      <p>
        You can cancel a monthly subscription anytime online at{" "}
        <a href="/billing">joinsoccercubs.com/billing</a>. No phone call is
        needed. Enter your email and we&apos;ll send you a secure link.
        Canceling stops all future charges, and your child&apos;s classes
        continue to the end of the month you&apos;ve already paid for.
      </p>
    ),
  },
  {
    id: "guarantee",
    title: "2-week satisfaction guarantee",
    body: (
      <>
        <p>
          If you&apos;re not happy within 14 days of your first payment,
          we&apos;ll refund that first payment in full. Just email{" "}
          <a href="mailto:joinsoccercubs@gmail.com">joinsoccercubs@gmail.com</a>{" "}
          within those 14 days. This covers monthly subscriptions and session
          or full-year payments.
        </p>
        <p>
          After 14 days, payments already charged aren&apos;t refunded,
          including for months or sessions already underway.
        </p>
      </>
    ),
  },
  {
    id: "freezing",
    title: "Freezing",
    body: (
      <p>
        If you&apos;re traveling or need a break, you can freeze a monthly
        subscription for 1 or 2 months at{" "}
        <a href="/billing">joinsoccercubs.com/billing</a>. You won&apos;t be
        charged while it&apos;s frozen, and billing starts again automatically
        when the freeze ends.
      </p>
    ),
  },
  {
    id: "price-changes",
    title: "Price changes",
    body: (
      <p>
        If our price is going to change, we&apos;ll email you at least 30 days
        before the change, so you have time to cancel if you&apos;d like to.
      </p>
    ),
  },
  {
    id: "referrals",
    title: "Referral program",
    body: (
      <>
        <p>
          When a current family refers a new family, both get $30 off one
          month. The new family&apos;s $30 comes off when they sign up with a
          referral code. The current family&apos;s $30 is added once the new
          family is past its 14-day refund window.
        </p>
        <p>
          There&apos;s a limit of one credit per new family. Credits have no
          cash value.
        </p>
      </>
    ),
  },
  {
    id: "failed-payments",
    title: "Failed payments",
    body: (
      <p>
        If a payment doesn&apos;t go through, Stripe may try the charge again
        and we&apos;ll contact you so you can update your payment method. We
        may pause your child&apos;s participation until the balance is paid.
        You are responsible for any fees your bank or card issuer charges.
      </p>
    ),
  },
  {
    id: "health-and-safety",
    title: "Taking part and safety",
    body: (
      <p>
        Soccer is physical activity, and even in carefully run classes minor
        injuries can happen. By enrolling, you confirm that your child is able
        to take part and that you&apos;ve told us about any allergies or
        medical needs. If anything changes, tell us through our{" "}
        <a href="/contact">contact page</a>, and keep your emergency contact up
        to date.
      </p>
    ),
  },
  {
    id: "emergency-care",
    title: "Emergency care",
    body: (
      <p>
        If your child is hurt or becomes seriously unwell in class, we&apos;ll
        contact you or your emergency contact. If we can&apos;t reach you, we
        may seek emergency medical care for your child, including calling
        emergency services.
      </p>
    ),
  },
  {
    id: "photos",
    title: "Photos",
    body: (
      <p>
        We only use a child&apos;s photo in advertising, on our website, or on
        social media with the parent&apos;s written permission. That&apos;s a
        separate choice at sign-up, and saying no never affects your
        child&apos;s place in class. You can change your answer anytime by
        emailing us.
      </p>
    ),
  },
  {
    id: "communications",
    title: "Emails from us",
    body: (
      <p>
        We send class updates by email. You can unsubscribe from updates, but
        we&apos;ll still email you about your enrollment and payments.
      </p>
    ),
  },
  {
    id: "assumption-of-risk",
    title: "Assumption of risk",
    body: (
      <p>
        Soccer is physical activity, and even carefully run classes for young
        children carry some risk of falls, collisions, and minor injuries. By
        enrolling your child you acknowledge these inherent risks and accept
        them on your child&apos;s behalf. This does not waive any right that
        cannot be waived under Virginia law.
      </p>
    ),
  },
  {
    id: "using-the-website",
    title: "Using the website",
    body: (
      <p>
        Please use the site only for its intended purpose: learning about
        Soccer Cubs, enrolling, and contacting us. Don&apos;t try to disrupt
        it, access areas you aren&apos;t authorized to use, or send automated
        or abusive submissions. The Soccer Cubs name, logo, photos, and text
        belong to Soccer Cubs, and you may not reuse them without our
        permission.
      </p>
    ),
  },
  {
    id: "liability",
    title: "Disclaimers and limits on liability",
    body: (
      <p>
        The website is provided &ldquo;as is.&rdquo; To the fullest extent the
        law allows, Soccer Cubs is not liable for indirect or consequential
        losses, and our total liability for any claim relating to the website
        or our classes is limited to the amount you paid us in the 12 months
        before the claim. Nothing in these terms limits liability that the law
        does not allow to be limited.
      </p>
    ),
  },
  {
    id: "privacy",
    title: "Your information",
    body: (
      <p>
        How we collect, use, and protect your and your child&apos;s
        information is described in our <a href="/privacy">Privacy Policy</a>,
        which is part of these terms.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes to these terms",
    body: (
      <p>
        We may update these terms from time to time. We&apos;ll change the date
        at the top of this page and, for significant changes, email the
        parents of enrolled children. Changes apply going forward. Continuing
        to use the site or keeping your child enrolled after a change means you
        accept the updated terms.
      </p>
    ),
  },
  {
    id: "governing-law",
    title: "Governing law",
    body: (
      <p>
        These terms are governed by the laws of the Commonwealth of Virginia,
        without regard to its conflict-of-laws rules. Any dispute will be
        handled in the state or federal courts located in Virginia.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact us",
    body: (
      <p>
        Questions about these terms? Email{" "}
        <a href="mailto:joinsoccercubs@gmail.com">joinsoccercubs@gmail.com</a>{" "}
        or use our <a href="/contact">contact page</a>.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      subtitle="The ground rules for classes, billing, and using our website."
      updated={TERMS_VERSION}
      intro={
        <p>
          These terms apply when you use joinsoccercubs.com or enroll your
          child in Soccer Cubs classes. By signing up or using the site, you
          agree to them. In these terms, &ldquo;we&rdquo; and &ldquo;us&rdquo;
          mean Soccer Cubs LLC, and &ldquo;you&rdquo; means the parent or guardian
          enrolling a child.
        </p>
      }
      sections={SECTIONS}
    />
  );
}
