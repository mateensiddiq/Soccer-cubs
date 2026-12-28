import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireAdmin } from "@/lib/adminAuth";
import { getEmail, PHOTO_BUCKET } from "@/lib/parentEmails";
import { supabaseAdmin } from "@/lib/supabase";

const MAX_BYTES = 4 * 1024 * 1024; // Vercel refuses bodies over 4.5 MB

/** Stores one photo, already shrunk to a JPEG by the composer. */
export async function POST(request: Request) {
  await requireAdmin();
  const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get("email"));
  if (!id.success || (await getEmail(id.data))?.status !== "draft") {
    return Response.json({ error: "This email can't be changed." }, { status: 400 });
  }

  const bytes = Buffer.from(await request.arrayBuffer());
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!isJpeg || bytes.length > MAX_BYTES) {
    return Response.json({ error: "That photo couldn't be used." }, { status: 400 });
  }

  const path = `${id.data}/${randomUUID()}.jpg`;
  const { error } = await supabaseAdmin()
    .storage.from(PHOTO_BUCKET)
    .upload(path, bytes, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) {
    console.error("Photo upload failed", error.message);
    return Response.json({ error: "The photo didn't upload. Try again." }, { status: 500 });
  }
  return Response.json({ path });
}
