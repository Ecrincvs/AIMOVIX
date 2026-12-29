"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { ErrorCode } from "@/i18n";
import { currentUser, endSession, hashPassword, safeNext, startSession, verifyPassword } from "./auth";
import { all, db, get, run } from "./db";
import { creatorOfUser, ownTitle } from "./queries";
import { searchText } from "./seed";
import { slugify } from "./text";
import { GENRES, KINDS, MATURITY, PLANS, type Kind } from "./types";
import { setting } from "./settings";
import { removeUpload } from "./uploads";

export type FormState = { error?: ErrorCode; ok?: boolean };

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);
const int = (f: FormData, k: string, min: number, max: number) => {
  const n = Number(str(f, k));
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};
async function needUser(next = "/") {
  const u = await currentUser();
  if (!u) redirect(`/giris?devam=${encodeURIComponent(next)}`);
  return u;
}

// --- oturum
const attempts = new Map<string, { n: number; until: number }>();
export async function login(_: FormState, f: FormData): Promise<FormState> {
  const email = str(f, "email").toLowerCase();
  const a = attempts.get(email);
  if (a && a.until > Date.now() && a.n >= 8) return { error: "throttle" };
  const row = get<{ id: number; password_hash: string }>("SELECT id,password_hash FROM users WHERE email=?", email);
  if (!(await verifyPassword(String(f.get("password") ?? "").slice(0, 200), row?.password_hash)) || !row) {
    if (attempts.size > 5000) attempts.clear();
    attempts.set(email, { n: (a && a.until > Date.now() ? a.n : 0) + 1, until: Date.now() + 6e5 });
    return { error: "login" };
  }
  attempts.delete(email);
  await startSession(row.id);
  redirect(safeNext(f.get("next")));
}
export async function register(_: FormState, f: FormData): Promise<FormState> {
  const name = str(f, "name"), email = str(f, "email").toLowerCase(), pw = String(f.get("password") ?? "");
  if (name.length < 2 || name.length > 60) return { error: "name" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "email" };
  if (pw.length < 8 || pw.length > 200) return { error: "password" };
  const r = run("INSERT INTO users(name,email,password_hash) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING", name, email, await hashPassword(pw));
  if (!r.changes) return { error: "emailTaken" };
  await startSession(Number(r.lastInsertRowid));
  redirect(safeNext(f.get("next")));
}
export async function logout() {
  await endSession();
  redirect("/");
}

// --- izleyici
async function toggle(table: "watchlist" | "likes" | "follows", col: string, id: number, next: string) {
  const u = await needUser(safeNext(next));
  if (!Number.isInteger(id)) return false;
  const on = !run(`DELETE FROM ${table} WHERE user_id=? AND ${col}=?`, u.id, id).changes;
  if (on) run(`INSERT INTO ${table}(user_id,${col}) SELECT ?,id FROM ${table === "follows" ? "creators" : "titles"} WHERE id=?`, u.id, id);
  refresh();
  return on;
}
export const toggleList = async (id: number, next: string) => toggle("watchlist", "title_id", id, next);
export const toggleLike = async (id: number, next: string) => toggle("likes", "title_id", id, next);
export const toggleFollow = async (id: number, next: string) => toggle("follows", "creator_id", id, next);

export async function removeHistory(id: number | null) {
  const u = await needUser("/profil?sekme=gecmis");
  if (id === null) run("DELETE FROM progress WHERE user_id=?", u.id);
  else run("DELETE FROM progress WHERE user_id=? AND title_id=?", u.id, Number(id));
  refresh();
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
/** Formdan gelen dosya yolu yalnızca bu kullanıcının yüklediği doğru türde bir dosyaysa kabul edilir. */
function ownFile(f: FormData, k: string, uid: number, media: "image" | "video", current: string | null) {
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
  };
  let status = old?.status ?? "draft";
  if (intent === "draft") status = "draft";
  if (intent === "publish") status = "published";
  if (status === "published") {
    if (intent === "publish" && f.get("ai") !== "on") return { error: "ai" };
    if (!files.cover) return { error: "cover" };
    if (kind === "film" && !files.video) return { error: "video" };
    if (kind !== "film" && !get("SELECT 1 x FROM episodes WHERE title_id=? AND video IS NOT NULL", id)) return { error: "episodes" };
  }
  const country = str(f, "country", 60);
  const vals = [title, str(f, "tagline", 140), str(f, "synopsis", 1200), genre, year, country, maturity, dur, files.cover, files.backdrop, files.trailer, files.video,
    status, date, searchText(title, genre, country, creator.name)];
  if (old) {
    run(`UPDATE titles SET title=?,tagline=?,synopsis=?,genre=?,year=?,country=?,maturity=?,duration_min=?,cover=?,backdrop=?,trailer=?,video=?,status=?,publish_at=?,search=? WHERE id=?`, ...vals, old.id);
    for (const k of ["cover", "backdrop", "trailer", "video"] as const) if (old[k] && old[k] !== files[k]) await removeUpload(old[k]);
    refresh();
    return { ok: true };
  }
  const r = run(`INSERT INTO titles(title,tagline,synopsis,genre,year,country,maturity,duration_min,cover,backdrop,trailer,video,status,publish_at,search,slug,creator_id,kind)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, ...vals, freeSlug("titles", "slug", title), creator.id, kind);
  redirect(`/studyo/yapim/${r.lastInsertRowid}?kaydedildi=1`);
}
export async function deleteTitle(id: number) {
  const u = await needUser("/studyo");
  const t = ownTitle(Number(id), u.id);
  if (t) {
    const files = [t.cover, t.backdrop, t.trailer, t.video, ...all<{ video: string | null }>("SELECT video FROM episodes WHERE title_id=?", t.id).map((e) => e.video)];
    // İzlenmiş yapımın ölçüm kaydı saklanır; dosyaları ve sayfası yine kaldırılır.
    if (get("SELECT 1 x FROM watch_sessions WHERE title_id=?", t.id)) {
      run("UPDATE titles SET archived_at=datetime('now'),status='draft',cover=NULL,backdrop=NULL,trailer=NULL,video=NULL WHERE id=?", t.id);
      run("UPDATE episodes SET video=NULL WHERE title_id=?", t.id);
    } else run("DELETE FROM titles WHERE id=?", t.id);
    for (const x of files) await removeUpload(x);
  }
  redirect("/studyo");
}
export async function addEpisode(_: FormState, f: FormData): Promise<FormState> {
  const u = await needUser("/studyo");
  const t = ownTitle(Number(str(f, "title_id")), u.id);
  if (!t || t.kind === "film") return { error: "generic" };
  const name = str(f, "name", 100), season = int(f, "season", 1, 100), number = int(f, "number", 1, 1000), dur = int(f, "duration_min", 1, 1000);
  if (!name) return { error: "title" };
  if (season === null || number === null || dur === null) return { error: "number" };
  const r = db().prepare("INSERT INTO episodes(title_id,season,number,title,duration_min,video,created_at) VALUES(?,?,?,?,?,?,datetime('now')) ON CONFLICT DO NOTHING")
    .run(t.id, season, number, name, dur, ownFile(f, "video", u.id, "video", null));
  if (!r.changes) return { error: "episodeTaken" };
  refresh();
  return { ok: true };
}
export async function deleteEpisode(id: number) {
  const u = await needUser("/studyo");
  const e = get<{ id: number; video: string | null }>(
    "SELECT e.id,e.video FROM episodes e JOIN titles t ON t.id=e.title_id JOIN creators c ON c.id=t.creator_id WHERE e.id=? AND c.user_id=?", Number(id), u.id);
  if (e) {
    run("DELETE FROM episodes WHERE id=?", e.id);
    await removeUpload(e.video);
  }
  refresh();
}

/** Üretici, program açılınca haber almak istediğini belirtir. Para ya da kimlik bilgisi alınmaz. */
export async function joinInterest() {
  const u = await needUser("/studyo");
  if (u.creator_id) run("INSERT INTO creator_program(creator_id,status) VALUES(?,'interested') ON CONFLICT DO NOTHING", u.creator_id);
  refresh();
}
