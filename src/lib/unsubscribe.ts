import "server-only";
import { z } from "zod";
import { supabaseAdmin } from "./supabase";

/** Opts out whoever that email was sent to. False if the link isn't a real one. */
export async function unsubscribe(recipientId: string): Promise<boolean> {
  if (!z.string().uuid().safeParse(recipientId).success) return false;
  const db = supabaseAdmin();
  const { data, error } = await db
    .from("email_recipients")
    .select("address")
    .eq("id", recipientId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return false;
  const { error: saveError } = await db
    .from("email_optouts")
    .upsert({ address: data.address }, { ignoreDuplicates: true });
  if (saveError) throw new Error(saveError.message);
  return true;
}
