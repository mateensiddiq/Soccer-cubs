import { unsubscribe } from "@/lib/unsubscribe";

/** The "Unsubscribe" button that Gmail and Apple Mail show at the top of an email. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const done = await unsubscribe((await params).id);
  return new Response(null, { status: done ? 200 : 404 });
}
