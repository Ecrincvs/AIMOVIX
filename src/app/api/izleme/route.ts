import { currentUser } from "@/lib/auth";
import { get } from "@/lib/db";
import { guestId } from "@/lib/guest";
import { gate, manages, titleBySlug } from "@/lib/queries";
import type { Episode } from "@/lib/types";
import { startWatch } from "@/lib/watch";

/** Oynatma başlayınca çağrılır ve süre bildirimleri için bir oturum açar. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b || typeof b.slug !== "string") return new Response(null, { status: 400 });
  const user = await currentUser();
  const t = titleBySlug(b.slug, user);
  const ep = t && b.episode ? get<Episode>("SELECT * FROM episodes WHERE id=? AND title_id=?", Number(b.episode) || 0, t.id) ?? null : null;
  if (!t || (ep && ep.review !== "ok" && !manages(user, t)) || (t.kind !== "film" && !ep) || gate(user, t, ep, false) !== "ok") return new Response(null, { status: 403 });
  const id = startWatch(req, user, user ? "" : await guestId(true), t, ep, String(b.source ?? ""));
  return id ? Response.json({ id }) : new Response(null, { status: 429 });
}
