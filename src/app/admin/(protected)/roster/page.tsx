import Link from "next/link";
import { requireAdmin } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabase";
import { currentAndUpcomingSessions, isEnrollmentOnRoster } from "@/lib/sessionRoster";

export const dynamic = "force-dynamic";

export default async function RosterSchoolsPage() {
  await requireAdmin();
  const db = supabaseAdmin();

  const [{ data: locations }, { data: enrollments }, { data: sessions }] = await Promise.all([
    db
      .from("locations")
      .select("id, name, address, pricing_mode")
      .order("display_order", { ascending: true }),
    db
      .from("enrollments")
      .select("location_id, status, session_id, is_full_year")
      .in("status", ["active", "past_due"]),
    db.from("sessions").select("id, location_id, name, start_date, end_date, display_order"),
  ]);

  // For session-based schools, count only the kids in the current session
  // (its own sign-ups plus Remaining Sessions families), so the number
  // rolls over on its own when the next session starts.
  const relevantSessionIdsByLocation = new Map<string, Set<string>>();
  for (const location of locations ?? []) {
    if (location.pricing_mode !== "sessions") continue;
    const locationSessions = (sessions ?? []).filter((s) => s.location_id === location.id);
    const [current] = currentAndUpcomingSessions(locationSessions);
    relevantSessionIdsByLocation.set(location.id, new Set(current ? [current.id] : []));
  }

  const counts = new Map<string, number>();
  for (const e of enrollments ?? []) {
    const relevantSessionIds = relevantSessionIdsByLocation.get(e.location_id);
    if (relevantSessionIds && !isEnrollmentOnRoster(e, relevantSessionIds)) continue;
    counts.set(e.location_id, (counts.get(e.location_id) ?? 0) + 1);
  }

  return (
    <div>
      <h1 className="text-3xl font-medium">Roster</h1>
      <div className="mt-6 space-y-3">
        {(locations ?? []).map((location) => (
          <Link
            key={location.id}
            href={`/admin/roster/${location.id}`}
            prefetch
            className="glass block rounded-3xl p-5 transition-transform active:scale-[0.985]"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-lg">{location.name}</p>
                {location.address && (
                  <p className="text-sm text-chalk/75">{location.address}</p>
                )}
              </div>
              <span className="text-4xl font-extralight">
                {counts.get(location.id) ?? 0}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
