import "server-only";
import { groupFamilies, type FamilyStatus } from "./audience";
import { currentAndUpcomingSessions, isEnrollmentOnRoster } from "./sessionRoster";
import { supabaseAdmin } from "./supabase";

/** Every family that can be emailed, plus the schools and classes to choose from. */
export async function getFamilies() {
  const db = supabaseAdmin();
  const [locations, groups, sessions, enrollments, optouts] = await Promise.all([
    db.from("locations").select("id, name, active, pricing_mode").order("display_order"),
    db.from("class_groups").select("id, location_id, label").eq("active", true).order("display_order"),
    db.from("sessions").select("id, location_id, name, start_date, end_date, display_order"),
    db
      .from("enrollments")
      .select(
        "child_name, parent_name, parent_email, location_id, class_group_id, session_id, is_full_year, status, paused_until"
      )
      .neq("status", "pending")
      .order("created_at", { ascending: false }),
    db.from("email_optouts").select("address"),
  ]);
  // Never email from a half-loaded list, least of all without the opt-outs.
  const error =
    locations.error ?? groups.error ?? sessions.error ?? enrollments.error ?? optouts.error;
  if (error) throw new Error(`Couldn't load families: ${error.message}`);

  const now = new Date();
  const upcoming = new Map(
    locations.data!.map((l) => [
      l.id,
      currentAndUpcomingSessions(sessions.data!.filter((s) => s.location_id === l.id)).map((s) => s.id),
    ])
  );
  const statusOf = (e: NonNullable<typeof enrollments.data>[number]): FamilyStatus => {
    if (e.status === "canceled") return "past";
    if (e.paused_until && new Date(e.paused_until) > now) return "paused";
    const school = locations.data!.find((l) => l.id === e.location_id);
    if (school?.pricing_mode !== "sessions") return "active";
    const ids = upcoming.get(e.location_id) ?? [];
    if (isEnrollmentOnRoster(e, new Set(ids.slice(0, 1)))) return "active";
    return isEnrollmentOnRoster(e, new Set(ids)) ? "later" : "past";
  };

  const optedOut = new Set(optouts.data!.map((o) => o.address as string));
  return {
    families: groupFamilies(
      enrollments.data!.map((e) => ({ ...e, status: statusOf(e) })),
      optedOut
    ),
    optedOut: optedOut.size,
    schools: locations.data!.map((l) => ({
      id: l.id as string,
      name: l.name as string,
      groups: groups.data!
        .filter((g) => g.location_id === l.id)
        .map((g) => ({ id: g.id as string, label: g.label as string })),
    })),
  };
}

export type SchoolChoice = Awaited<ReturnType<typeof getFamilies>>["schools"][number];
