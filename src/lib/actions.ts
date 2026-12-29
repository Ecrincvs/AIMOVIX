"use server";
import { refresh, revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ErrorCode } from "@/i18n";
import { adultOnly, currentUser, endOtherSessions, endSession, hashPassword, safeNext, startSession, switchProfile, verifyPassword } from "./auth";
import { all, get, run } from "./db";
import { guestId } from "./guest";
import { mailOn, sendCode } from "./mail";
import { creatorOfUser, notices, ownTitle, titleBySlug } from "./queries";
import { searchText } from "./seed";
import { parseClock, slugify } from "./text";
import { removeAccount, removeTitle } from "./remove";
import { checkLink, makeCode, spendCode, spendLink } from "./tokens";
import { COLORS, GENRES, KINDS, MATURITY, MAX_PROFILES, PLANS, REASONS, type Episode, type Kind, type Review, type User } from "./types";
import { setting } from "./settings";
import { removeUpload } from "./uploads";

export type FormState = { error?: ErrorCode; ok?: boolean };

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const int = (f: FormData, k: string, min: number, max: number) => {
  const n = Number(str(f, k));
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};
/** Çocuk profili yalnızca açıkça izin verilen işlemleri yapabilir. */
async function needUser(next = "/", kidsOk = false) {
  const u = await currentUser();
  if (!u) redirect(`/giris?devam=${encodeURIComponent(next)}`);
  if (!kidsOk) adultOnly(u);
  return u;
}

// --- oturum
const attempts = new Map<string, { n: number; until: number }>();
/** Şifreyi denetler; aynı hesap için 8 yanlış denemeden sonra 10 dakika bekletir. */
async function tryPassword(email: string, pw: string): Promise<{ id: number } | "login" | "throttle"> {
  const a = attempts.get(email);
  if (a && a.until > Date.now() && a.n >= 8) return "throttle";
  const row = get<{ id: number; password_hash: string }>("SELECT id,password_hash FROM users WHERE email=?", email);
  if (!(await verifyPassword(pw.slice(0, 200), row?.password_hash)) || !row) {
    if (attempts.size > 5000) attempts.clear();
    attempts.set(email, { n: (a && a.until > Date.now() ? a.n : 0) + 1, until: Date.now() + 6e5 });
    return "login";
  }
  attempts.delete(email);
  return { id: row.id };
}
const COMMON = ["12345678", "123456789", "1234567890", "password", "sifre123", "qwerty123", "11223344", "87654321", "asdfghjk", "qwertyui", "password1", "sifresifre", "galatasaray", "fenerbahce", "besiktas"];
function badPassword(pw: string): ErrorCode | null {
  if (pw.length < 8 || pw.length > 200) return "password";
  return COMMON.includes(pw.toLowerCase()) || /^(.)\1+$/.test(pw) ? "weak" : null;
}
async function mailVerify(uid: number, email: string) {
  const code = mailOn() ? makeCode(uid, "verify") : null;
  return !!code && sendCode(email, "verify", code);
}
export async function login(_: FormState, f: FormData): Promise<FormState> {
  const r = await tryPassword(str(f, "email").toLowerCase(), String(f.get("password") ?? ""));
  if (typeof r === "string") return { error: r };
  await startSession(r.id);
  const next = safeNext(f.get("next"));
  redirect(get<{ n: number }>("SELECT count(*) n FROM profiles WHERE user_id=?", r.id)!.n > 1 ? `/profiller?devam=${encodeURIComponent(next)}` : next);
}
export async function register(_: FormState, f: FormData): Promise<FormState> {
  const name = str(f, "name"), email = str(f, "email").toLowerCase(), pw = String(f.get("password") ?? "");
  if (name.length < 2 || name.length > 60) return { error: "name" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "email" };
  const bad = badPassword(pw);
  if (bad) return { error: bad };
  if (f.get("terms") !== "on") return { error: "terms" };
  const r = run("INSERT INTO users(name,email,password_hash,terms_at) VALUES(?,?,?,datetime('now')) ON CONFLICT(email) DO NOTHING", name, email, await hashPassword(pw));
  if (!r.changes) return { error: "emailTaken" };
  await startSession(Number(r.lastInsertRowid));
  if (mailOn()) {
    await mailVerify(Number(r.lastInsertRowid), email);
    redirect(`/eposta-dogrula?devam=${encodeURIComponent(safeNext(f.get("next")))}`);
  }
  redirect(safeNext(f.get("next")));
}
export async function logout() {
  await endSession();
  redirect("/");
}

/** Hesabın var olup olmadığını söylemez; yanıt her durumda aynıdır. */
export async function requestReset(_: FormState, f: FormData): Promise<FormState> {
  const email = str(f, "email").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "email" };
  if (!mailOn()) return { error: "mailOff" };
  const u = get<{ id: number; email: string }>("SELECT id,email FROM users WHERE email=?", email), code = u && makeCode(u.id, "reset");
  // Beklenmez ki yanıt süresi hesabın varlığını ele vermesin.
  if (u && code) void sendCode(u.email, "reset", code);
  return { ok: true };
}
async function setPassword(uid: number, hash: string): Promise<never> {
  run("UPDATE users SET password_hash=? WHERE id=?", hash, uid);
  run("DELETE FROM sessions WHERE user_id=?", uid);
  await startSession(uid);
  redirect("/profil?sekme=hesap");
}
/** E-postayla gelen kodla yeni şifre. Kodu bilen adresin sahibidir, bu yüzden adres de doğrulanmış sayılır. */
export async function resetByCode(_: FormState, f: FormData): Promise<FormState> {
  const pw = String(f.get("password") ?? ""), bad = badPassword(pw), email = str(f, "email").toLowerCase();
  if (bad) return { error: bad };
  const hash = await hashPassword(pw), u = get<{ id: number }>("SELECT id FROM users WHERE email=?", email);
  if (!u || !spendCode(u.id, "reset", str(f, "code").replace(/\D/g, ""))) return { error: "code" };
  run("UPDATE users SET email_verified_at=coalesce(email_verified_at,datetime('now')) WHERE id=?", u.id);
  attempts.delete(email);
  return setPassword(u.id, hash);
}
/** `npm run sifre` bağlantısıyla yeni şifre. */
export async function resetPassword(_: FormState, f: FormData): Promise<FormState> {
  const pw = String(f.get("password") ?? ""), bad = badPassword(pw), code = str(f, "kod");
  if (bad) return { error: bad };
  if (!checkLink(code)) return { error: "link" };
  const hash = await hashPassword(pw), uid = spendLink(code);
  return uid ? setPassword(uid, hash) : { error: "link" };
}
export async function verifyEmail(_: FormState, f: FormData): Promise<FormState> {
  const u = await needUser("/eposta-dogrula");
  if (!u.verified) {
    if (!spendCode(u.id, "verify", str(f, "code").replace(/\D/g, ""))) return { error: "code" };
    run("UPDATE users SET email_verified_at=datetime('now') WHERE id=?", u.id);
  }
  refresh();
  return { ok: true };
}
export async function resendVerify(): Promise<FormState> {
  const u = await needUser("/eposta-dogrula");
  if (u.verified) return { ok: true };
  if (!mailOn()) return { error: "mailOff" };
  if (!(await mailVerify(u.id, u.email))) return { error: "mailFail" };
  refresh();
  return { ok: true };
}
export async function changePassword(_: FormState, f: FormData): Promise<FormState> {
  const u = await needUser("/profil?sekme=hesap");
  const pw = String(f.get("password") ?? ""), bad = badPassword(pw);
  if (bad) return { error: bad };
  const r = await tryPassword(u.email.toLowerCase(), String(f.get("current") ?? ""));
  if (typeof r === "string") return { error: r === "login" ? "current" : r };
  run("UPDATE users SET password_hash=? WHERE id=?", await hashPassword(pw), u.id);
  await endOtherSessions(u.id);
  return { ok: true };
}
export async function deleteAccount(_: FormState, f: FormData): Promise<FormState> {
  const u = await needUser("/profil?sekme=hesap");
  const r = await tryPassword(u.email.toLowerCase(), String(f.get("current") ?? ""));
  if (typeof r === "string") return { error: r === "login" ? "current" : r };
  if (u.admin && get<{ n: number }>("SELECT count(*) n FROM user_roles")!.n < 2) return { error: "lastAdmin" };
  await removeAccount(u);
  await endSession();
  redirect("/");
}
export async function saveNews(on: boolean) {
  const u = await needUser("/profil?sekme=hesap");
  // Açıldığı anda bekleyen eski haberler e-postayla gönderilmez.
  if (on) for (const n of notices(u.id)) run("INSERT OR IGNORE INTO mailed(user_id,key) VALUES(?,?)", u.id, n.key);
  run("UPDATE users SET mail_news=? WHERE id=?", on ? 1 : 0, u.id);
  refresh();
}
export async function stopNews(_: FormState, f: FormData): Promise<FormState> {
  const code = str(f, "kod");
  return code && run("UPDATE users SET mail_news=0 WHERE unsub=?", code).changes ? { ok: true } : { error: "link" };
}

// --- izleyici
export async function markSeen(keys: string[]) {
  const u = await needUser("/bildirimler");
  const mine = new Set(notices(u.id).map((n) => n.key));
  for (const k of Array.isArray(keys) ? keys.slice(0, 50) : []) if (mine.has(k)) run("INSERT OR IGNORE INTO seen(user_id,key) VALUES(?,?)", u.id, k);
  refresh();
}
export async function confirmAge() {
  (await cookies()).set("aimovix_yas", "1", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 180 * 86400 });
  refresh();
}
export async function report(_: FormState, f: FormData): Promise<FormState> {
  const u = await currentUser(), t = titleBySlug(str(f, "slug"), null), reason = REASONS.find((r) => r === f.get("reason"));
  if (!t || !reason) return { error: "reason" };
  const viewer = u ? `u${u.id}` : `m${await guestId(true)}`;
  if (get<{ n: number }>("SELECT count(*) n FROM reports WHERE viewer=? AND created_at>datetime('now','-1 day')", viewer)!.n >= 10) return { error: "reportLimit" };
  run("INSERT INTO reports(title_id,viewer,reason,note) VALUES(?,?,?,?)", t.id, viewer, reason, str(f, "note", 500));
  return { ok: true };
}
async function toggle(table: "watchlist" | "likes" | "follows", col: string, id: number, next: string) {
  const follow = table === "follows", u = await needUser(safeNext(next), !follow);
  if (!Number.isInteger(id)) return false;
  const owner = follow ? "user_id" : "profile_id", who = follow ? u.id : u.profile_id;
  const on = !run(`DELETE FROM ${table} WHERE ${owner}=? AND ${col}=?`, who, id).changes;
  if (on) run(`INSERT INTO ${table}(${owner},${col}) SELECT ?,id FROM ${follow ? "creators" : "titles"} WHERE id=?`, who, id);
  refresh();
  return on;
}
export const toggleList = async (id: number, next: string) => toggle("watchlist", "title_id", id, next);
export const toggleLike = async (id: number, next: string) => toggle("likes", "title_id", id, next);
export const toggleFollow = async (id: number, next: string) => toggle("follows", "creator_id", id, next);

export async function removeHistory(id: number | null) {
  const u = await needUser("/profil?sekme=gecmis", true);
  if (id === null) {
    run("DELETE FROM progress WHERE profile_id=?", u.profile_id);
    run("DELETE FROM episode_progress WHERE profile_id=?", u.profile_id);
  } else {
    run("DELETE FROM progress WHERE profile_id=? AND title_id=?", u.profile_id, Number(id));
    run("DELETE FROM episode_progress WHERE profile_id=? AND episode_id IN (SELECT id FROM episodes WHERE title_id=?)", u.profile_id, Number(id));
  }
  refresh();
}

// --- profiller
type ProfileRow = { id: number; name: string; kids: number; pin_hash: string | null; main: number };
const profileOf = (uid: number, id: number) =>
  get<ProfileRow>("SELECT id,name,kids,pin_hash,id=(SELECT min(id) FROM profiles x WHERE x.user_id=p.user_id) main FROM profiles p WHERE id=? AND user_id=?", id, uid);
export async function chooseProfile(_: FormState, f: FormData): Promise<FormState> {
  const u = await needUser("/profiller", true), p = profileOf(u.id, Number(str(f, "id")));
  if (!p) return { error: "generic" };
  if (p.pin_hash && p.id !== u.profile_id) {
    const key = `pin:${p.id}`, a = attempts.get(key), n = a && a.until > Date.now() ? a.n : 0;
    if (n >= 5) return { error: "throttle" };
    // Deneme, denetimden önce sayılır; aynı anda gönderilen istekler sınırı aşamaz.
    attempts.set(key, { n: n + 1, until: Date.now() + 6e5 });
    if (!(await verifyPassword(str(f, "pin", 4), p.pin_hash))) return { error: "pin" };
    attempts.delete(key);
  }
  await switchProfile(p.id);
  // Üst menü ve tarayıcıda saklanan sayfalar önceki profile ait; hepsi yenilenir.
  revalidatePath("/", "layout");
  redirect(safeNext(f.get("next")));
}
/** PIN'li profili ve çocuk profilini değiştirmek hesap şifresi ister. */
async function profileLock(u: User, p: ProfileRow, f: FormData): Promise<ErrorCode | null> {
  if (!p.pin_hash && !p.kids) return null;
  const r = await tryPassword(u.email.toLowerCase(), String(f.get("current") ?? ""));
  return typeof r !== "string" ? null : r === "login" ? "current" : r;
}
export async function saveProfile(_: FormState, f: FormData): Promise<FormState> {
  const u = await needUser("/profiller"), id = Number(str(f, "id")) || 0, old = id ? profileOf(u.id, id) : undefined;
  if (id && !old) return { error: "generic" };
  const name = str(f, "name", 31), color = int(f, "color", 0, COLORS.length - 1) ?? 0, kids = f.get("kids") === "on" && !old?.main ? 1 : 0, pin = str(f, "pin", 10);
  if (!name || name.length > 30) return { error: "profileName" };
  if (pin && !/^\d{4}$/.test(pin)) return { error: "pinFormat" };
  const locked = old && (await profileLock(u, old, f));
  if (locked) return { error: locked };
  const hash = kids || f.get("pin_off") === "on" ? null : pin ? await hashPassword(pin) : old?.pin_hash ?? null;
  if (old) run("UPDATE profiles SET name=?,color=?,kids=?,pin_hash=? WHERE id=?", name, color, kids, hash, id);
  else if (!run("INSERT INTO profiles(user_id,name,color,kids,pin_hash) SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM profiles WHERE user_id=?)<?", u.id, name, color, kids, hash, u.id, MAX_PROFILES).changes) return { error: "profileLimit" };
  refresh();
  return { ok: true };
}
export async function deleteProfile(_: FormState, f: FormData): Promise<FormState> {
  const u = await needUser("/profiller"), p = profileOf(u.id, Number(str(f, "id")));
  if (!p || p.main || p.id === u.profile_id) return { error: "generic" };
  const locked = await profileLock(u, p, f);
  if (locked) return { error: locked };
  // Silinen profille açık cihazlar ana profile düşmesin, yeniden giriş istesin.
  run("DELETE FROM sessions WHERE profile_id=?", p.id);
  run("DELETE FROM profiles WHERE id=?", p.id);
  refresh();
  return { ok: true };
}
export async function choosePlan(f: FormData) {
  const u = await needUser("/abonelik");
  if (setting("access") === "free") redirect("/abonelik");
  const plan = PLANS.find((p) => p === f.get("plan"));
  if (plan) run("UPDATE users SET plan=? WHERE id=?", plan, u.id);
  redirect("/abonelik?durum=guncellendi");
}
export async function saveAccount(_: FormState, f: FormData): Promise<FormState> {
  const u = await needUser("/profil?sekme=hesap");
  const name = str(f, "name");
  if (name.length < 2 || name.length > 60) return { error: "name" };
  run("UPDATE users SET name=? WHERE id=?", name, u.id);
  run("UPDATE profiles SET name=? WHERE id=(SELECT min(id) FROM profiles WHERE user_id=?) AND name=?", name.slice(0, 30), u.id, u.name);
  refresh();
  return { ok: true };
}

// --- üretici
export async function saveCreator(_: FormState, f: FormData): Promise<FormState> {
  const u = await needUser("/studyo");
  const name = str(f, "name");
  if (name.length < 2 || name.length > 60) return { error: "name" };
  const own = creatorOfUser(u.id);
  if (own) {
    run("UPDATE creators SET name=?,country=?,bio=? WHERE id=?", name, str(f, "country", 60), str(f, "bio", 400), own.id);
    for (const t of all<{ id: number; title: string; genre: string; country: string }>("SELECT id,title,genre,country FROM titles WHERE creator_id=?", own.id))
      run("UPDATE titles SET search=? WHERE id=?", searchText(t.title, t.genre, t.country, name), t.id);
    refresh();
    return { ok: true };
  }
  run("INSERT INTO creators(user_id,handle,name,country,bio) VALUES(?,?,?,?,?)", u.id, freeSlug("creators", "handle", name), name, str(f, "country", 60), str(f, "bio", 400));
  redirect("/studyo");
}
function freeSlug(table: "creators" | "titles", col: "handle" | "slug", name: string) {
  const base = slugify(name) || "yapim";
  for (let i = 1; ; i++) {
    const s = i === 1 ? base : `${base}-${i}`;
    if (!get(`SELECT 1 x FROM ${table} WHERE ${col}=?`, s)) return s;
  }
}
/** Denetim açıkken yeni ya da dosyası değişen içerik onay bekler. Yöneticinin kaldırdığı içerik kaldırılmış kalır. */
function nextReview(u: User, now: Review | undefined, changed: boolean): Review {
  if (now === "blocked") return "blocked";
  if (u.admin || setting("moderation") === "off") return "ok";
  return !now || changed ? "pending" : now;
}
/** Formdan gelen dosya yolu yalnızca bu kullanıcının yüklediği doğru türde bir dosyaysa kabul edilir. */
function ownFile(f: FormData, k: string, uid: number, media: "image" | "video" | "text", current: string | null) {
  const v = str(f, k);
  if (!v) return null;
  if (v === current) return current;
  const file = v.startsWith("/medya/") ? v.slice(7) : "";
  return get("SELECT 1 x FROM uploads WHERE file=? AND user_id=? AND media=?", file, uid, media) ? v : current;
}

export async function saveTitle(_: FormState, f: FormData): Promise<FormState> {
  const u = await needUser("/studyo");
  const creator = creatorOfUser(u.id);
  if (!creator) redirect("/studyo");
  const id = Number(str(f, "id")) || 0;
  const old = id ? ownTitle(id, u.id) : undefined;
  if (id && !old) return { error: "generic" };

  const title = str(f, "title", 101), genre = str(f, "genre"), date = str(f, "publish_at"), intent = str(f, "intent");
  const kind: Kind = old?.kind ?? KINDS.find((k) => k === f.get("kind")) ?? "film";
  const maturity = MATURITY.find((m) => m === f.get("maturity")) ?? "Genel";
  const year = int(f, "year", 1900, 2100), dur = int(f, "duration_min", 1, 1000);
  if (!title || title.length > 100) return { error: "title" };
  if (!(GENRES as readonly string[]).includes(genre)) return { error: "genre" };
  if (year === null || dur === null) return { error: "number" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return { error: "date" };

  const files = {
    cover: ownFile(f, "cover", u.id, "image", old?.cover ?? null), backdrop: ownFile(f, "backdrop", u.id, "image", old?.backdrop ?? null),
    trailer: ownFile(f, "trailer", u.id, "video", old?.trailer ?? null), video: kind === "film" ? ownFile(f, "video", u.id, "video", old?.video ?? null) : null,
    subtitle: kind === "film" ? ownFile(f, "subtitle", u.id, "text", old?.subtitle ?? null) : null,
  };
  // Yaş sınırının düşürülmesi de yeniden onay ister; çocuk profilleri bu bilgiye güvenir.
  const younger = !!old && MATURITY.indexOf(maturity) < (MATURITY as readonly string[]).indexOf(old.maturity);
  const review = nextReview(u, old?.review, younger || (["cover", "backdrop", "trailer", "video", "subtitle"] as const).some((k) => files[k] !== (old?.[k] ?? null)));
  let status = old?.status ?? "draft";
  if (intent === "draft") status = "draft";
  if (intent === "publish") status = "published";
  if (status === "published") {
    if (intent === "publish" && mailOn() && !u.verified) return { error: "verify" };
    if (intent === "publish" && f.get("ai") !== "on") return { error: "ai" };
    if (!files.cover) return { error: "cover" };
    if (kind === "film" && !files.video) return { error: "video" };
    if (kind !== "film" && !get("SELECT 1 x FROM episodes WHERE title_id=? AND video IS NOT NULL", id)) return { error: "episodes" };
  }
  const country = str(f, "country", 60);
  const vals = [title, str(f, "tagline", 140), str(f, "synopsis", 1200), genre, year, country, maturity, dur, files.cover, files.backdrop, files.trailer, files.video,
    status, date, searchText(title, genre, country, creator.name), files.subtitle, review];
  if (old) {
    run(`UPDATE titles SET title=?,tagline=?,synopsis=?,genre=?,year=?,country=?,maturity=?,duration_min=?,cover=?,backdrop=?,trailer=?,video=?,status=?,publish_at=?,search=?,subtitle=?,review=? WHERE id=?`, ...vals, old.id);
    for (const k of ["cover", "backdrop", "trailer", "video", "subtitle"] as const) if (old[k] && old[k] !== files[k]) await removeUpload(old[k]);
    refresh();
    return { ok: true };
  }
  const r = run(`INSERT INTO titles(title,tagline,synopsis,genre,year,country,maturity,duration_min,cover,backdrop,trailer,video,status,publish_at,search,subtitle,review,slug,creator_id,kind)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, ...vals, freeSlug("titles", "slug", title), creator.id, kind);
  redirect(`/studyo/yapim/${r.lastInsertRowid}?kaydedildi=1`);
}
export async function deleteTitle(id: number) {
  const u = await needUser("/studyo");
  const t = ownTitle(Number(id), u.id);
  if (t) await removeTitle(t);
  redirect("/studyo");
}
/** Bölüm ekler; formda `id` varsa o bölümü günceller. */
export async function saveEpisode(_: FormState, f: FormData): Promise<FormState> {
  const u = await needUser("/studyo");
  const t = ownTitle(Number(str(f, "title_id")), u.id);
  if (!t || t.kind === "film") return { error: "generic" };
  const id = Number(str(f, "id")) || 0;
  const old = id ? get<Episode>("SELECT * FROM episodes WHERE id=? AND title_id=?", id, t.id) : undefined;
  if (id && !old) return { error: "generic" };
  const name = str(f, "name", 100), season = int(f, "season", 1, 100), number = int(f, "number", 1, 1000), dur = int(f, "duration_min", 1, 1000);
  if (!name) return { error: "title" };
  if (season === null || number === null || dur === null) return { error: "number" };
  if (get("SELECT 1 x FROM episodes WHERE title_id=? AND season=? AND number=? AND id<>?", t.id, season, number, id)) return { error: "episodeTaken" };
  const from = str(f, "intro_start"), to = str(f, "intro_end"), introStart = parseClock(from || "0"), introEnd = to ? parseClock(to) : null;
  if ((from && !to) || introStart === null || (to && (introEnd === null || introEnd <= introStart))) return { error: "intro" };
  const video = ownFile(f, "video", u.id, "video", old?.video ?? null), subtitle = ownFile(f, "subtitle", u.id, "text", old?.subtitle ?? null);
  let still = ownFile(f, "still", u.id, "image", old?.still ?? null);
  // Form açıkken videodan alınan kare silinmesin; video değişirse eski videodan alınmış kare kalkar.
  if (!still && !str(f, "still_was") && old?.still_auto) still = old.still;
  let auto = still && still === old?.still ? old.still_auto : 0;
  if (auto && video !== old?.video) { still = null; auto = 0; }
  const review = nextReview(u, old?.review, video !== (old?.video ?? null) || subtitle !== (old?.subtitle ?? null) || (!auto && still !== (old?.still ?? null) && !!still));
  const vals = [season, number, name, dur, video, subtitle, review, str(f, "synopsis", 400), still, auto, to ? introStart : null, introEnd];
  if (old) {
    run("UPDATE episodes SET season=?,number=?,title=?,duration_min=?,video=?,subtitle=?,review=?,synopsis=?,still=?,still_auto=?,intro_start=?,intro_end=? WHERE id=?", ...vals, id);
    for (const [was, now] of [[old.video, video], [old.subtitle, subtitle], [old.still, still]]) if (was !== now) await removeUpload(was);
  } else run("INSERT INTO episodes(season,number,title,duration_min,video,subtitle,review,synopsis,still,still_auto,intro_start,intro_end,title_id,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'))", ...vals, t.id);
  refresh();
  return { ok: true };
}
export async function deleteEpisode(id: number) {
  const u = await needUser("/studyo");
  const e = get<{ id: number; video: string | null; subtitle: string | null; still: string | null }>(
    "SELECT e.id,e.video,e.subtitle,e.still FROM episodes e JOIN titles t ON t.id=e.title_id JOIN creators c ON c.id=t.creator_id WHERE e.id=? AND c.user_id=?", Number(id), u.id);
  if (e) {
    run("DELETE FROM episodes WHERE id=?", e.id);
    await removeUpload(e.video);
    await removeUpload(e.subtitle);
    await removeUpload(e.still);
  }
  refresh();
}

/** Üretici, program açılınca haber almak istediğini belirtir. Para ya da kimlik bilgisi alınmaz. */
export async function joinInterest() {
  const u = await needUser("/studyo");
  if (u.creator_id) run("INSERT INTO creator_program(creator_id,status) VALUES(?,'interested') ON CONFLICT DO NOTHING", u.creator_id);
  refresh();
}
