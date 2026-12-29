import { currentUser } from "@/lib/auth";
import { guestId } from "@/lib/guest";
import { beat, scan } from "@/lib/watch";

/** Oynatıcının düzenli bildirimi: konum ve son bildirimden beri oynatılan süre. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const pos = Number(b?.position), dur = Number(b?.duration), played = Number(b?.played);
  if (typeof b?.session !== "string" || !(pos >= 0) || !(dur > 0 && dur < 86400) || !(played >= 0)) return new Response(null, { status: 400 });
  const user = await currentUser();
  if (!beat(b.session, user, user ? "" : await guestId(false), pos, dur, played)) return new Response(null, { status: 410 });
  scan();
  return new Response(null, { status: 204 });
}
