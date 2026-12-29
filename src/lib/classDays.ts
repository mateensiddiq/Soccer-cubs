// Which classes happen on a given day, worked out from each school's saved
// class day, group times and (for schools like Harmony) session dates.

export type ClassSchool = {
  id: string;
  name: string;
  class_day: string | null;
  pricing_mode: "monthly" | "sessions";
};
export type ClassGroupTime = {
  id: string;
  location_id: string;
  label: string;
  time_range: string | null;
};
export type SessionDates = { location_id: string; start_date: string; end_date: string };
export type ClassSlot = {
  groupId: string;
  schoolId: string;
  school: string;
  label: string;
  timeRange: string | null;
  /** Minutes after midnight; null when no time is saved. */
  startsAt: number | null;
  endsAt: number | null;
};

/** Reads times typed like "11:30 - 12:15 PM", where only the end says AM or PM. */
export function parseTimeRange(range: string | null): { start: number; end: number } | null {
  const m = range?.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return null;
  const noon = m[5].toUpperCase() === "PM" ? 720 : 0;
  const end = (Number(m[3]) % 12) * 60 + Number(m[4]) + noon;
  const start = (Number(m[1]) % 12) * 60 + Number(m[2]) + noon;
  return { start: start > end ? start - 720 : start, end };
}

/** Minutes per class, or null when times are missing or the classes differ. */
export function classLength(ranges: (string | null)[]): number | null {
  const lengths = new Set(
    ranges.map((r) => {
      const time = parseTimeRange(r);
      return time && time.end - time.start;
    })
  );
  return lengths.size === 1 ? [...lengths][0] : null;
}

/** `iso` is a YYYY-MM-DD calendar date. */
export function classesOn(
  iso: string,
  schools: ClassSchool[],
  groups: ClassGroupTime[],
  sessions: SessionDates[]
): ClassSlot[] {
  const weekday = new Date(`${iso}T12:00:00Z`)
    .toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })
    .toLowerCase();

  return schools
    .filter((s) => s.class_day?.trim().toLowerCase().startsWith(weekday))
    .filter(
      (s) =>
        s.pricing_mode !== "sessions" ||
        sessions.some((x) => x.location_id === s.id && x.start_date <= iso && iso <= x.end_date)
    )
    .flatMap((s) =>
      groups
        .filter((g) => g.location_id === s.id)
        .map((g) => {
          const time = parseTimeRange(g.time_range);
          return {
            groupId: g.id,
            schoolId: s.id,
            school: s.name,
            label: g.label,
            timeRange: g.time_range,
            startsAt: time?.start ?? null,
            endsAt: time?.end ?? null,
          };
        })
    )
    .sort((a, b) => (a.startsAt ?? 1440) - (b.startsAt ?? 1440));
}
