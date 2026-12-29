import "server-only";
import { randomBytes } from "node:crypto";
import { all, get, run, tx } from "./db";
import type { Title, User } from "./types";
import { removeUpload } from "./uploads";

/** İzlenmiş yapımın ölçüm kaydı saklanır; dosyaları ve sayfası yine kaldırılır. */
export async function removeTitle(t: Pick<Title, "id" | "cover" | "backdrop" | "trailer" | "video" | "subtitle">) {
  const files = [t.cover, t.backdrop, t.trailer, t.video, t.subtitle, ...all<{ video: string | null; subtitle: string | null; still: string | null }>("SELECT video,subtitle,still FROM episodes WHERE title_id=?", t.id).flatMap((e) => [e.video, e.subtitle, e.still])];
  tx(() => {
    if (get("SELECT 1 x FROM watch_sessions WHERE title_id=?", t.id)) {
      run("UPDATE titles SET archived_at=datetime('now'),status='draft',featured=0,cover=NULL,backdrop=NULL,trailer=NULL,video=NULL,subtitle=NULL WHERE id=?", t.id);
      run("UPDATE episodes SET video=NULL,subtitle=NULL,still=NULL WHERE title_id=?", t.id);
    } else run("DELETE FROM titles WHERE id=?", t.id);
  });
  for (const x of files) await removeUpload(x);
}
/** Hesabı, yapımlarını ve dosyalarını siler. İzlenme sayıları kişiyle bağı koparılarak kalır. */
export async function removeAccount(u: User) {
  if (u.creator_id) for (const t of all<Title>("SELECT * FROM titles WHERE creator_id=?", u.creator_id)) await removeTitle(t);
  for (const f of all<{ url: string }>("SELECT '/medya/'||file url FROM uploads WHERE user_id=?", u.id)) await removeUpload(f.url);
  tx(() => {
    const was = `u${u.id}`, anon = `s${randomBytes(12).toString("hex")}`;
    run("UPDATE watch_sessions SET user_id=NULL,viewer=? WHERE viewer=?", anon, was);
    run("UPDATE views SET viewer=? WHERE viewer=?", anon, was);
    run("UPDATE reports SET viewer=? WHERE viewer=?", anon, was);
    run("UPDATE fraud_flags SET subject=? WHERE subject=?", anon, was);
    run("DELETE FROM viewer_clock WHERE viewer=?", was);
    if (u.creator_id) {
      if (get("SELECT 1 x FROM titles WHERE creator_id=?", u.creator_id)) {
        run("UPDATE creators SET user_id=NULL,name='Silinmiş hesap',handle=?,country='',bio='' WHERE id=?", `silinen-${u.creator_id}`, u.creator_id);
        run("DELETE FROM follows WHERE creator_id=?", u.creator_id);
        run("DELETE FROM creator_program WHERE creator_id=?", u.creator_id);
      } else run("DELETE FROM creators WHERE id=?", u.creator_id);
    }
    run("DELETE FROM users WHERE id=?", u.id);
  });
}
