"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabase";

const text = (max: number) => z.string().trim().max(max);
const templateSchema = z.object({
  name: text(80).min(1),
  greeting: text(200).min(1),
  sign_off: text(400).min(1),
  subject: text(200),
  guidance: text(3000),
  example: text(8000),
});

// Browsers submit text boxes with Windows line breaks.
const field = (form: FormData, key: string) => String(form.get(key) ?? "").replace(/\r\n/g, "\n");

export async function saveTemplate(form: FormData) {
  await requireAdmin();
  const values = {
    ...templateSchema.parse(
      Object.fromEntries(Object.keys(templateSchema.shape).map((key) => [key, field(form, key)]))
    ),
    show_skill_block: form.get("show_skill_block") === "on",
  };
  const db = supabaseAdmin();
  const id = form.get("id");
  const { error } = id
    ? await db.from("email_templates").update(values).eq("id", z.string().uuid().parse(id))
    : await db.from("email_templates").insert(values);
  if (error) throw new Error(error.message);
  revalidatePath("/admin", "layout");
  redirect("/admin/templates?saved=1");
}

export async function deleteTemplate(form: FormData) {
  await requireAdmin();
  const { error } = await supabaseAdmin()
    .from("email_templates")
    .delete()
    .eq("id", z.string().uuid().parse(form.get("id")));
  if (error) throw new Error(error.message);
  revalidatePath("/admin", "layout");
  redirect("/admin/templates");
}

export async function saveEmailSettings(form: FormData) {
  await requireAdmin();
  const { error } = await supabaseAdmin()
    .from("admin_settings")
    .upsert([
      { key: "skill_block", value: text(500).parse(field(form, "skill_block")) },
      { key: "postal_address", value: text(200).parse(field(form, "postal_address")) },
    ]);
  if (error) throw new Error(error.message);
  revalidatePath("/admin", "layout");
  redirect("/admin/templates?saved=1");
}
