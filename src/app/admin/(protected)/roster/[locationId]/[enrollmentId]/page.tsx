import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/adminAuth";
import { formatFreezeDate } from "@/lib/subscriptionFreeze";
import { supabaseAdmin } from "@/lib/supabase";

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

const yesNo = (answer: boolean | null) =>
  answer === null ? "Not answered, so treat as no" : answer ? "Yes" : "No";

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-sm text-chalk/70">{label}</p>
      <p className="wrap-anywhere">{value}</p>
    </div>
  );
}

export default async function PlayerDetailPage({
  params,
}: {
  params: Promise<{ locationId: string; enrollmentId: string }>;
}) {
  await requireAdmin();
  const { locationId, enrollmentId } = await params;
  const db = supabaseAdmin();

  const { data: enrollment } = await db
    .from("enrollments")
    .select(
      "*, locations(name), class_groups(label), sessions(name)"
    )
    .eq("id", enrollmentId)
    .eq("location_id", locationId)
    .single();

  if (!enrollment) notFound();

  const withRelations = enrollment as unknown as typeof enrollment & {
    locations?: { name?: string };
    class_groups?: { label?: string };
    sessions?: { name?: string };
  };

  return (
    <div>
      <Link
        href={`/admin/roster/${locationId}`}
        className="inline-flex min-h-11 items-center text-sm font-semibold text-chalk/80 hover:text-chalk"
      >
        ← {withRelations.locations?.name ?? "Back"}
      </Link>

      <h1 className="mt-2 text-3xl font-medium">
        {enrollment.child_name}
      </h1>
      <p className="mt-1 text-sm text-chalk/75">
        {formatAge(enrollment.child_dob)} old
        {enrollment.status === "past_due" && (
          <span className="ml-2 text-xs font-bold text-night bg-flare rounded-full px-3 py-1">
            Past Due
          </span>
        )}
      </p>

      <div className="glass mt-6 rounded-3xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Date of Birth" value={enrollment.child_dob} />
          <Field
            label="Class"
            value={
              withRelations.class_groups?.label ??
              withRelations.sessions?.name ??
              (enrollment.is_full_year ? "Remaining Sessions" : null)
            }
          />
        </div>

        <Field
          label="Address"
          value={
            [enrollment.child_address, enrollment.child_city, enrollment.child_state, enrollment.child_zip]
              .filter(Boolean)
              .join(", ") || null
          }
        />

        <Field label="Allergies or medical needs" value={enrollment.allergies ?? "Not answered yet"} />

        <Field label="Notes" value={enrollment.notes} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field
            label="Emergency medical care"
            value={enrollment.emergency_care_ok_at ? "Permission given" : "Not answered yet"}
          />
          <Field
            label="Able to take part"
            value={enrollment.activity_ok_at ? "Confirmed" : "Not answered yet"}
          />
          <Field label="Photos to class families" value={yesNo(enrollment.photos_families)} />
          <Field label="Photos on website, flyers, social" value={yesNo(enrollment.photos_public)} />
          <Field label="Referred by" value={enrollment.referred_by} />
          <Field label="Came from" value={enrollment.source} />
          <Field
            label="Agreed to the Terms"
            value={
              enrollment.terms_agreed_at &&
              `${formatFreezeDate(new Date(enrollment.terms_agreed_at).getTime() / 1000)} (Terms dated ${enrollment.terms_version})`
            }
          />
        </div>

        <div className="pt-4 border-t border-white/10">
          <p className="font-semibold mb-2">Parent #1</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Name" value={enrollment.parent_name} />
            <Field
              label="Email"
              value={
                <a href={`mailto:${enrollment.parent_email}`} className="inline-flex min-h-11 items-center text-sun underline underline-offset-4">
                  {enrollment.parent_email}
                </a>
              }
            />
            <Field
              label="Phone"
              value={
                enrollment.parent_phone && (
                  <a href={`tel:${enrollment.parent_phone}`} className="inline-flex min-h-11 items-center text-sun underline underline-offset-4">
                    {enrollment.parent_phone}
                  </a>
                )
              }
            />
          </div>
        </div>

        {(enrollment.parent2_name || enrollment.parent2_phone) && (
          <div className="pt-4 border-t border-white/10">
            <p className="font-semibold mb-2">Parent #2</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Name" value={enrollment.parent2_name} />
              <Field
                label="Phone"
                value={
                  enrollment.parent2_phone && (
                    <a href={`tel:${enrollment.parent2_phone}`} className="inline-flex min-h-11 items-center text-sun underline underline-offset-4">
                      {enrollment.parent2_phone}
                    </a>
                  )
                }
              />
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-white/10">
          <p className="font-semibold mb-2">Emergency Contact #1</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Name" value={enrollment.emergency1_name} />
            <Field
              label="Phone"
              value={
                enrollment.emergency1_phone && (
                  <a href={`tel:${enrollment.emergency1_phone}`} className="inline-flex min-h-11 items-center text-sun underline underline-offset-4">
                    {enrollment.emergency1_phone}
                  </a>
                )
              }
            />
          </div>
        </div>

        {(enrollment.emergency2_name || enrollment.emergency2_phone) && (
          <div className="pt-4 border-t border-white/10">
            <p className="font-semibold mb-2">Emergency Contact #2</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Name" value={enrollment.emergency2_name} />
              <Field
                label="Phone"
                value={
                  enrollment.emergency2_phone && (
                    <a href={`tel:${enrollment.emergency2_phone}`} className="inline-flex min-h-11 items-center text-sun underline underline-offset-4">
                      {enrollment.emergency2_phone}
                    </a>
                  )
                }
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
