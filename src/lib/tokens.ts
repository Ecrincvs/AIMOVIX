import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { get, run } from "./db";

type Kind = "reset" | "verify";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const LIFE: Record<Kind, number> = { reset: 36e5, verify: 48 * 36e5 };

/** Bir saatte en çok 5 bağlantı üretilir; fazlasında null döner. Veritabanında yalnızca özeti durur. */
export function makeToken(uid: number, kind: Kind) {
  run("DELETE FROM tokens WHERE expires_at<?", Date.now());
  if (get<{ n: number }>("SELECT count(*) n FROM tokens WHERE user_id=? AND kind=? AND created_at>?", uid, kind, Date.now() - 36e5)!.n >= 5) return null;
  const t = randomBytes(32).toString("base64url");
  run("INSERT INTO tokens(token_hash,user_id,kind,created_at,expires_at) VALUES(?,?,?,?,?)", sha(t), uid, kind, Date.now(), Date.now() + LIFE[kind]);
  return t;
}
export const checkToken = (t: string, kind: Kind) =>
  get<{ user_id: number }>("SELECT user_id FROM tokens WHERE token_hash=? AND kind=? AND expires_at>?", sha(t), kind, Date.now())?.user_id;
export function useUpToken(t: string, kind: Kind) {
  const uid = checkToken(t, kind);
  if (uid) run("DELETE FROM tokens WHERE user_id=? AND kind=?", uid, kind);
  return uid;
}
