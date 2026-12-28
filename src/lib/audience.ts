// Who a parent email goes to. Used by both the composer screen and the
// server, so the count on screen and the list that is sent can't disagree.

export type FamilyStatus = "active" | "paused" | "later" | "past";

export type Family = {
  email: string; // lowercase
  parent: string;
  kids: { name: string; schoolId: string; groupId: string | null; status: FamilyStatus }[];
};

export type Audience = {
  statuses: FamilyStatus[];
  classes: string[]; // school or class group ids; empty means every school
  picked: string[]; // added by hand, whatever their status
  excluded: string[]; // unticked by hand
};

export const ALL_ACTIVE: Audience = { statuses: ["active"], classes: [], picked: [], excluded: [] };

function matches(family: Family, { statuses, classes }: Audience): boolean {
  // A "come back" email must not reach someone who still has a child enrolled.
  const allPast = family.kids.every((k) => k.status === "past");
  return family.kids.some(
    (k) =>
      statuses.includes(k.status) &&
      (k.status !== "past" || allPast) &&
      (classes.length === 0 ||
        classes.includes(k.schoolId) ||
        (k.groupId !== null && classes.includes(k.groupId)))
  );
}

/** Everyone the choices point at, including anyone unticked. */
export function matchingFamilies(families: Family[], audience: Audience): Family[] {
  return families.filter((f) => audience.picked.includes(f.email) || matches(f, audience));
}

export function recipientsOf(families: Family[], audience: Audience): Family[] {
  return matchingFamilies(families, audience).filter((f) => !audience.excluded.includes(f.email));
}

export type EnrollmentForEmail = {
  child_name: string;
  parent_name: string;
  parent_email: string;
  location_id: string;
  class_group_id: string | null;
  status: FamilyStatus;
};

/** One entry per parent email, however many children they have. */
export function groupFamilies(rows: EnrollmentForEmail[], optedOut: Set<string>): Family[] {
  const families = new Map<string, Family>();
  for (const row of rows) {
    const email = row.parent_email.trim().toLowerCase();
    if (!email || optedOut.has(email)) continue;
    const family = families.get(email) ?? { email, parent: row.parent_name.trim(), kids: [] };
    family.kids.push({
      name: row.child_name.trim(),
      schoolId: row.location_id,
      groupId: row.class_group_id,
      status: row.status,
    });
    families.set(email, family);
  }
  return [...families.values()].sort((a, b) => a.parent.localeCompare(b.parent));
}
