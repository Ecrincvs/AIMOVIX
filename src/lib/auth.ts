import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { get, run } from "./db";
import type { User } from "./types";

const COOKIE = "aimovix_oturum";
const DAYS = 30;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const derive = (pw: string, salt: Buffer) =>
  new Promise<Buffer>((ok, no) => scrypt(pw, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))));

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(pw, salt)).toString("hex")}`;
}
export async function verifyPassword(pw: string, stored: string | undefined) {
  // Hesap yoksa da aynı işi yap ki yanıt süresi hesabın varlığını ele vermesin.
  const [salt, key] = (stored ?? `${"0".repeat(32)}:${"0".repeat(128)}`).split(":");
  const ok = timingSafeEqual(await derive(pw, Buffer.from(salt, "hex")), Buffer.from(key, "hex"));
  return ok && !!stored;
}
export async function startSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expires = Date.now() + DAYS * 864e5;
  run("DELETE FROM sessions WHERE expires_at < ?", Date.now());
  run("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)", sha(token), userId, expires);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", expires: new Date(expires),
    secure: process.env.NODE_ENV === "production" && process.env.AIMOVIX_HTTP !== "1",
  });
}
export async function endSession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) run("DELETE FROM sessions WHERE token_hash=?", sha(t));
  jar.delete(COOKIE);
}
/** Şifre değişince diğer cihazlardaki oturumlar kapanır. */
export async function endOtherSessions(uid: number) {
  run("DELETE FROM sessions WHERE user_id=? AND token_hash<>?", uid, sha((await cookies()).get(COOKIE)?.value ?? ""));
}
export const currentUser = cache(async (): Promise<User | null> => {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  return get<User>(
    `SELECT u.id,u.name,u.email,u.plan,iif(p.kids,NULL,c.id) creator_id,iif(p.kids,NULL,c.handle) creator_handle,c.id owner_id,
     (p.kids=0 AND EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=u.id AND r.role='admin')) admin,u.email_verified_at IS NOT NULL verified,u.mail_news,
     p.id profile_id,p.name profile,p.color,p.kids,(SELECT count(*) FROM profiles x WHERE x.user_id=u.id) profiles FROM sessions s
     JOIN users u ON u.id=s.user_id JOIN profiles p ON p.user_id=u.id AND p.id=coalesce(s.profile_id,(SELECT min(id) FROM profiles x WHERE x.user_id=u.id)) LEFT JOIN creators c ON c.user_id=u.id WHERE s.token_hash=? AND s.expires_at>?`, sha(t), Date.now()) ?? null;
});

/** Bu cihazdaki oturumu seçilen profile geçirir. */
export async function switchProfile(id: number) {
  run("UPDATE sessions SET profile_id=? WHERE token_hash=?", id, sha((await cookies()).get(COOKIE)?.value ?? ""));
}
/** Hesap, stüdyo ve abonelik sayfaları çocuk profiline kapalıdır. */
export function adultOnly(user: User | null) {
  if (user?.kids) redirect("/profiller");
}

/** Yalnızca site içi yollara dönülür; "//baska-site" gibi adresler reddedilir. */
export const safeNext = (v: unknown) => (typeof v === "string" && /^\/(?![/\\])[^\s\\]*$/.test(v) ? v : "/");
