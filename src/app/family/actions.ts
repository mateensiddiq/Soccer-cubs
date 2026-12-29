"use server";

import { redirect } from "next/navigation";
import { kidsNeedingAnswers } from "@/lib/billingToken";
import { supabaseAdmin } from "@/lib/supabase";
import { safetyAnswersSchema } from "@/lib/validation";

export async function saveAnswers(token: string, enrollmentId: string, formData: FormData) {
  const page = `/family?token=${encodeURIComponent(token)}`;
  const kids = await kidsNeedingAnswers(token);
  // Already answered (a second tap) or an old link: the page explains which.
  if (!kids?.some((kid) => kid.id === enrollmentId)) redirect(page);

  const parsed = safetyAnswersSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect(`${page}&error=1`);

  const now = new Date().toISOString();
  const { error } = await supabaseAdmin()
    .from("enrollments")
    .update({
      allergies: parsed.data.allergies,
      emergency_care_ok_at: now,
      activity_ok_at: now,
      photos_families: parsed.data.photosFamilies,
      photos_public: parsed.data.photosPublic,
    })
    .eq("id", enrollmentId)
    // The link only fills in blanks. It can't change answers already given.
    .is("emergency_care_ok_at", null);
  if (error) throw new Error(error.message);
  redirect(page);
}
