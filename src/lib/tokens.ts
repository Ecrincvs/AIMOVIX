import "server-only";
import { createHash, randomInt } from "node:crypto";
import { get, run } from "./db";

type Kind = "reset" | "verify";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const TRIES = 5;

/** 6 haneli, 10 dakikalık kod. Yeni kod eskisini geçersiz kılar; saatte en çok 5 kod üretilir, fazlasında null döner. */
export function makeCode(uid: number, kind: Kind) {
  run("DELETE FROM tokens WHERE created_at<? AND expires_at<?", Date.now() - 36e5, Date.now());
  if (get<{ n: number }>("SELECT count(*) n FROM tokens WHERE user_id=? AND kind=? AND created_at>?", uid, kind, Date.now() - 36e5)!.n >= 5) return null;
  run("UPDATE tokens SET expires_at=0 WHERE user_id=? AND kind=?", uid, kind);
  const code = String(randomInt(1e6)).padStart(6, "0"), now = Date.now();
  run("INSERT INTO tokens(token_hash,user_id,kind,created_at,expires_at) VALUES(?,?,?,?,?)", sha(`${uid}:${kind}:${now}:${code}`), uid, kind, now, now + 6e5);
  return code;
}
const live = (uid: number, kind: Kind) =>
  get<{ token_hash: string; created_at: number }>("SELECT token_hash,created_at FROM tokens WHERE user_id=? AND kind=? AND expires_at>? AND attempts<? AND link=0 ORDER BY created_at DESC LIMIT 1", uid, kind, Date.now(), TRIES);
export const codeWaiting = (uid: number, kind: Kind) => !!live(uid, kind);
/** Doğru kod bir kez kullanılır; 5 yanlış denemede kod geçersiz olur. */
export function spendCode(uid: number, kind: Kind, code: string) {
  const t = live(uid, kind);
  if (!t) return false;
  if (sha(`${uid}:${kind}:${t.created_at}:${code}`) !== t.token_hash) {
    run("UPDATE tokens SET attempts=attempts+1 WHERE token_hash=?", t.token_hash);
    return false;
  }
  run("DELETE FROM tokens WHERE user_id=? AND kind=?", uid, kind);
  return true;
}
/** `npm run sifre` komutunun ürettiği uzun bağlantı. */
export const checkLink = (t: string) =>
  get<{ user_id: number }>("SELECT user_id FROM tokens WHERE token_hash=? AND kind='reset' AND link=1 AND expires_at>?", sha(t), Date.now())?.user_id;
export function spendLink(t: string) {
  const uid = checkLink(t);
  if (uid) run("DELETE FROM tokens WHERE user_id=? AND kind='reset'", uid);
  return uid;
}
