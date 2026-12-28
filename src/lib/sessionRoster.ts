// Works out which of a sessions-mode location's sessions are still relevant
// to the roster, purely from their dates, so the admin counts roll over on
// their own at the start of each new session (no manual cleanup needed).
//
// A session stays "current" until the next session's start_date arrives,
// so the gap week between sessions still shows the session that just ran.
// Everything before the current session has ended and drops off the roster.

import { easternDateParts } from "./easternTime";

export type DatedSession = {
  id: string;
  name: string;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  display_order: number;
};

export function todayEasternIso(now: Date = new Date()): string {
  const { year, month, day } = easternDateParts(now);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * The current session plus every later one, in date order. The first entry
 * is the current session. Before the first session starts, that's the first
 * session; after the last one ends, the last session stays current.
 */
export function currentAndUpcomingSessions<T extends DatedSession>(
  sessions: T[],
  now: Date = new Date()
): T[] {
  const sorted = [...sessions].sort(
    (a, b) => a.start_date.localeCompare(b.start_date) || a.display_order - b.display_order
  );
  if (sorted.length === 0) return [];
  const today = todayEasternIso(now);
  let currentIndex = 0;
  sorted.forEach((s, i) => {
    if (s.start_date <= today) currentIndex = i;
  });
  return sorted.slice(currentIndex);
}

/**
 * Whether an enrollment at a sessions-mode location still belongs on the
 * roster: single-session kids only while their session is current or
 * upcoming, and Remaining Sessions kids as long as any session is.
 */
export function isEnrollmentOnRoster(
  enrollment: { session_id: string | null; is_full_year: boolean },
  relevantSessionIds: Set<string>
): boolean {
  if (enrollment.is_full_year) return relevantSessionIds.size > 0;
  // No session recorded: keep showing it (under "Unassigned") so nobody
  // silently disappears from the roster.
  if (!enrollment.session_id) return true;
  return relevantSessionIds.has(enrollment.session_id);
}
