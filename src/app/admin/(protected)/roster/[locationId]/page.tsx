import Link from "next/link";
import { notFound } from "next/navigation";
import CopyButton from "@/components/admin/CopyButton";
import SubmitButton from "@/components/admin/SubmitButton";
import { requireAdmin } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabase";
import {
  currentAndUpcomingSessions,
  isEnrollmentOnRoster,
} from "@/lib/sessionRoster";
import { emailMissingAnswers } from "./actions";

export const dynamic = "force-dynamic";

function formatAge(dob: string): string {
  const birth = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return "";
  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  let months = now.getMonth() - birth.getMonth();
  if (now.getDate() < birth.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years < 1) return `${months} mo`;
  return months === 0 ? `${years} yr` : `${years} yr ${months} mo`;
}

type EnrollmentRow = {
  id: string;
  child_name: string;
  child_dob: string;
  status: string;
  class_group_id: string | null;
  session_id: string | null;
  is_full_year: boolean;
  paused_until: string | null;
  cancel_at: string | null;
  photos_families: boolean | null;
  emergency_care_ok_at: string | null;
  answers_requested_at: string | null;
};

type Category = {
  key: string;
  label: string | null;
  enrollments: EnrollmentRow[];
};

const isPaused = (e: EnrollmentRow) => e.paused_until !== null && new Date(e.paused_until) > new Date();

/** For pasting into an email to the school. Paused kids aren't in class, so they're left out. */
const namesOf = (enrollments: EnrollmentRow[]) =>
  enrollments.filter((e) => !isPaused(e)).map((e) => e.child_name.trim());

const askedThisWeek = (at: string | null) =>
  at !== null && Date.now() - new Date(at).getTime() < 7 * 24 * 60 * 60 * 1000;

export default async function RosterLocationPage({
  params,
}: {
  params: Promise<{ locationId: string }>;
}) {
  await requireAdmin();
  const { locationId } = await params;
  const db = supabaseAdmin();

  const [{ data: location }, { data: enrollments }, { data: classGroups }, { data: sessions }] =
    await Promise.all([
      db.from("locations").select("id, name, pricing_mode").eq("id", locationId).single(),
      db
        .from("enrollments")
        .select(
          "id, child_name, child_dob, status, class_group_id, session_id, is_full_year, paused_until, cancel_at, photos_families, emergency_care_ok_at, answers_requested_at",
        )
        .eq("location_id", locationId)
        .in("status", ["active", "past_due"])
        .order("child_name", { ascending: true }),
      db
        .from("class_groups")
        .select("id, label, display_order")
        .eq("location_id", locationId)
        .eq("active", true)
        .order("display_order", { ascending: true }),
      // All sessions, not just ones still open for sign-ups: a session that's
      // closed to new sign-ups can still be running. Which ones show is
      // decided by date below.
      db
        .from("sessions")
        .select("id, name, start_date, end_date, display_order")
        .eq("location_id", locationId),
    ]);

  if (!location) notFound();

  let allEnrollments = (enrollments ?? []) as EnrollmentRow[];
  let categories: Category[];
  let summary = `${allEnrollments.length} enrolled`;

  if (location.pricing_mode === "sessions") {
    // Sessions that have already ended drop off on their own once the next
    // one starts; Remaining Sessions families show under every session
    // they cover.
    const relevantSessions = currentAndUpcomingSessions(sessions ?? []);
    const relevantSessionIds = new Set(relevantSessions.map((s) => s.id));
    allEnrollments = allEnrollments.filter((e) =>
      isEnrollmentOnRoster(e, relevantSessionIds),
    );

    const bySession = new Map<string, EnrollmentRow[]>();
    const remaining: EnrollmentRow[] = [];
    const unassigned: EnrollmentRow[] = [];
    for (const e of allEnrollments) {
      if (e.is_full_year) remaining.push(e);
      else if (e.session_id) {
        if (!bySession.has(e.session_id)) bySession.set(e.session_id, []);
        bySession.get(e.session_id)!.push(e);
      } else unassigned.push(e);
    }
    categories = [
      ...relevantSessions.map((s, i) => ({
        key: s.id,
        label: i === 0 ? `${s.name} (now)` : s.name,
        enrollments: [...(bySession.get(s.id) ?? []), ...remaining].sort(
          (a, b) => a.child_name.localeCompare(b.child_name),
        ),
      })),
      ...(unassigned.length > 0
        ? [{ key: "unassigned", label: "Unassigned", enrollments: unassigned }]
        : []),
    ];
    const current = categories[0];
    if (relevantSessions.length > 0 && current) {
      summary = `${current.enrollments.length} in ${relevantSessions[0].name} right now`;
    }
  } else if ((classGroups ?? []).length > 1) {
    const byGroup = new Map<string, EnrollmentRow[]>();
    const unassigned: EnrollmentRow[] = [];
    for (const e of allEnrollments) {
      if (e.class_group_id) {
        if (!byGroup.has(e.class_group_id)) byGroup.set(e.class_group_id, []);
        byGroup.get(e.class_group_id)!.push(e);
      } else unassigned.push(e);
    }
    categories = [
      ...(classGroups ?? []).map((g) => ({
        key: g.id,
        label: g.label,
        enrollments: byGroup.get(g.id) ?? [],
      })),
      ...(unassigned.length > 0
        ? [{ key: "unassigned", label: "Unassigned", enrollments: unassigned }]
        : []),
    ];
  } else {
    categories = [{ key: "all", label: null, enrollments: allEnrollments }];
  }

  // Joined before we asked about allergies, consent and photos.
  const unanswered = allEnrollments.filter((e) => !e.emergency_care_ok_at);
  const toAsk = unanswered.filter((e) => !askedThisWeek(e.answers_requested_at));

  // Sessions overlap, so each one gets its own button instead.
  const allNames =
    location.pricing_mode === "sessions"
      ? ""
      : categories
          .map((c) => ({ label: c.label, names: namesOf(c.enrollments) }))
          .filter((c) => c.names.length > 0)
          .map((c) => [c.label, ...c.names].filter(Boolean).join("\n"))
          .join("\n\n");

  return (
    <div>
      <Link
        href="/admin/roster"
        className="inline-flex min-h-11 items-center text-sm font-semibold text-chalk/80 hover:text-chalk"
      >
        ← All Schools
      </Link>
      <h1 className="mt-2 text-3xl font-medium">
        {location.name}
      </h1>
      <p className="mt-1 text-sm text-chalk/75">{summary}</p>
      {allNames && (
        <div className="mt-4">
          <CopyButton text={allNames}>Copy all names</CopyButton>
        </div>
      )}

      {unanswered.length > 0 && (
        <details className="glass mt-4 rounded-3xl px-5 py-2">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-semibold">
            <span>
              {unanswered.length} {unanswered.length === 1 ? "kid is" : "kids are"} missing safety answers
            </span>
            <span className="shrink-0 text-sun underline underline-offset-4">Ask parents</span>
          </summary>
          <div className="pb-3">
            <p className="text-sm text-chalk/80">
              Allergies, emergency care, taking part, and photo permission. Each parent gets their
              own private link, good for 30 days.
            </p>
            {toAsk.length > 0 ? (
              <form action={emailMissingAnswers.bind(null, toAsk.map((e) => e.id))} className="mt-3">
                <SubmitButton pendingText="Sending…">
                  {`Email the parents of ${toAsk.length} ${toAsk.length === 1 ? "kid" : "kids"}`}
                </SubmitButton>
              </form>
            ) : (
              <p className="mt-3 text-sm font-semibold">
                All of their parents were emailed in the last week. You can remind them after that.
              </p>
            )}
          </div>
        </details>
      )}

      <div className="mt-6 space-y-4">
        {allEnrollments.length === 0 && (
          <p className="text-sm text-chalk/75">No active players yet.</p>
        )}
        {allEnrollments.length > 0 &&
          categories.map((category) => (
            <section key={category.key} className="glass rounded-3xl p-5">
              {category.label && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold flex items-center gap-2">
                    {category.label}
                    <span className="text-xs font-semibold text-chalk bg-white/12 rounded-full px-2 py-0.5">
                      {category.enrollments.length}
                    </span>
                  </h2>
                  {namesOf(category.enrollments).length > 0 && (
                    <CopyButton text={namesOf(category.enrollments).join("\n")}>Copy names</CopyButton>
                  )}
                </div>
              )}
              <div className="space-y-2">
                {category.enrollments.length === 0 ? (
                  <p className="text-sm text-chalk/75">
                    No one signed up here yet.
                  </p>
                ) : (
                  category.enrollments.map((e) => (
                    <Link
                      key={e.id}
                      href={`/admin/roster/${locationId}/${e.id}`}
                      className="glass-row flex items-center justify-between gap-3 rounded-2xl px-4 py-3"
                    >
                      <div>
                        <p className="font-semibold">
                          {e.child_name}
                        </p>
                        <p className="text-sm text-chalk/75">
                          {formatAge(e.child_dob)}
                        </p>
                      </div>
                      <div className="flex flex-wrap justify-end gap-2">
                        {e.is_full_year && (
                          <span className="text-xs font-semibold text-chalk bg-white/12 rounded-full px-3 py-1">
                            Remaining Sessions
                          </span>
                        )}
                        {e.photos_families === false && (
                          <span className="text-xs font-bold text-night bg-flare rounded-full px-3 py-1">
                            No photos
                          </span>
                        )}
                        {isPaused(e) && (
                          <span className="text-xs font-bold text-night bg-sun rounded-full px-3 py-1">
                            Paused
                          </span>
                        )}
                        {e.cancel_at && (
                          <span className="text-xs font-bold text-night bg-flare rounded-full px-3 py-1">
                            Leaving
                          </span>
                        )}
                        {e.status === "past_due" && (
                          <span className="text-xs font-bold text-night bg-flare rounded-full px-3 py-1">
                            Past Due
                          </span>
                        )}
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </section>
          ))}
      </div>
    </div>
  );
}
