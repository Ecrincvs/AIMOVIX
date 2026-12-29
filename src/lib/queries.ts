import "server-only";
import { all, get } from "./db";
import { distance, fold } from "./text";
import { setting } from "./settings";
import type { Creator, Episode, Kind, Title, User } from "./types";

const COLS = `t.id,t.slug,t.creator_id,t.kind,t.title,t.tagline,t.synopsis,t.genre,t.year,t.country,t.maturity,t.duration_min,
 t.cover,t.backdrop,t.trailer,t.video,t.lettering,t.focus_wide,t.focus_tight,t.featured,t.status,t.publish_at,t.subtitle,t.review,t.review_note,t.created_at,
 c.name creator_name,c.handle creator_handle,
 (SELECT count(*) FROM views v WHERE v.title_id=t.id) views,(SELECT count(*) FROM episodes e WHERE e.title_id=t.id AND e.review='ok') episode_count`;
const FROM = "FROM titles t JOIN creators c ON c.id=t.creator_id";
const LIVE = "t.status='published' AND t.publish_at<=date('now','localtime') AND t.archived_at IS NULL AND t.review='ok'";

export type Sort = "yeni" | "populer" | "ad";
const ORDER: Record<Sort, string> = {
  yeni: "t.publish_at DESC,t.id DESC", populer: "views DESC,t.publish_at DESC,t.id DESC", ad: "t.search",
};
type Filter = { kind?: Kind; genre?: string; q?: string; creator?: number };
function where(o: Filter) {
  const w = [LIVE], p: (string | number)[] = [];
  if (o.kind) { w.push("t.kind=?"); p.push(o.kind); }
  if (o.genre) { w.push("t.genre=?"); p.push(o.genre); }
  if (o.creator) { w.push("t.creator_id=?"); p.push(o.creator); }
  for (const word of o.q ? fold(o.q).split(/\s+/).filter(Boolean).slice(0, 8) : []) { w.push("instr(t.search,?)>0"); p.push(word); }
  return [w.join(" AND "), p] as const;
}
export function listTitles(o: Filter & { sort?: Sort; limit?: number; offset?: number } = {}) {
  const [w, p] = where(o);
  return all<Title>(`SELECT ${COLS} ${FROM} WHERE ${w} ORDER BY ${ORDER[o.sort ?? "yeni"]} LIMIT ? OFFSET ?`, ...p, o.limit ?? 60, o.offset ?? 0);
}
export function countTitles(o: Filter = {}) {
  const [w, p] = where(o);
  return get<{ n: number }>(`SELECT count(*) n ${FROM} WHERE ${w}`, ...p)!.n;
}
/** Son 30 günde gerçekten izlenenler. */
export const mostWatched = (limit: number) =>
  all<Title & { recent: number }>(`SELECT ${COLS},(SELECT count(*) FROM views v WHERE v.title_id=t.id AND v.day>date('now','-30 days')) recent ${FROM} WHERE ${LIVE} AND recent>0 ORDER BY recent DESC,t.publish_at DESC LIMIT ?`, limit);

/** Yazım hatasında en yakın yapımlar: her kelime, 4 harfe kadar 1, daha uzunsa 2 harf sapabilir. */
export function similarTitles(q: string, limit = 12) {
  const words = fold(q).split(/\s+/).filter((w) => w.length > 2).slice(0, 6);
  if (!words.length) return [];
  const hits = all<{ id: number; search: string }>(`SELECT t.id,t.search ${FROM} WHERE ${LIVE}`).map((t) => {
    const text = t.search.split(/\s+/);
    let sum = 0;
    for (const w of words) {
      const best = Math.min(...text.map((x) => distance(w, x)));
      if (best > (w.length <= 4 ? 1 : 2)) return null;
      sum += best;
    }
    return { id: t.id, sum };
  }).filter((x) => x !== null).sort((a, b) => a.sum - b.sum).slice(0, limit);
  return hits.map((h) => get<Title>(`SELECT ${COLS} ${FROM} WHERE t.id=?`, h.id)!);
}
export const pinnedTitles = () => all<Title>(`SELECT ${COLS} ${FROM} WHERE ${LIVE} AND t.featured>0 AND coalesce(t.backdrop,t.cover) IS NOT NULL ORDER BY t.featured DESC LIMIT 5`);
/** Panelden seçilen yapımlar; hiç seçilmemişse en yeni üç yapım. */
export function featuredTitles() {
  const pinned = pinnedTitles();
  return pinned.length ? pinned : listTitles({ limit: 12 }).filter((t) => t.backdrop ?? t.cover).slice(0, 3);
}
/** Taslak, ileri tarihli ve incelemedeki içerik yalnızca sahibine ve yöneticiye görünür. */
export const titleBySlug = (slug: string, user: User | null) =>
  get<Title>(`SELECT ${COLS} ${FROM} WHERE t.slug=? AND ((${LIVE}) OR (t.archived_at IS NULL AND (c.user_id=? OR 1=?)))`, slug, user?.id ?? -1, user?.admin ? 1 : 0);
export const ownTitle = (id: number, userId: number) => get<Title>(`SELECT ${COLS} ${FROM} WHERE t.id=? AND c.user_id=? AND t.archived_at IS NULL`, id, userId);
export const ownTitles = (userId: number) => all<Title>(`SELECT ${COLS} ${FROM} WHERE c.user_id=? AND t.archived_at IS NULL ORDER BY t.id DESC`, userId);
export const manages = (user: User | null, t: { creator_id: number }) => !!user && (!!user.admin || user.creator_id === t.creator_id);
/** `every` yalnızca sahibi ve yönetici için: incelemedeki bölümler de gelir. */
export const episodesOf = (id: number, every = false) => all<Episode>(`SELECT * FROM episodes WHERE title_id=? ${every ? "" : "AND review='ok'"} ORDER BY season,number`, id);
export const genresOf = (kind?: Kind) =>
  all<{ genre: string }>(`SELECT DISTINCT t.genre genre ${FROM} WHERE ${LIVE} ${kind ? "AND t.kind=?" : ""}`, ...(kind ? [kind] : []))
    .map((r) => r.genre).sort((a, b) => a.localeCompare(b, "tr"));

const CREATOR = `SELECT c.*,(SELECT count(*) FROM follows f WHERE f.creator_id=c.id) followers,
 (SELECT count(*) FROM titles t WHERE t.creator_id=c.id AND ${LIVE}) title_count FROM creators c`;
export const listCreators = (limit = 60, offset = 0) => all<Creator>(`SELECT * FROM (${CREATOR}) WHERE title_count>0 ORDER BY title_count DESC,followers DESC,id LIMIT ? OFFSET ?`, limit, offset);
export const countCreators = () => get<{ n: number }>(`SELECT count(*) n FROM (${CREATOR}) WHERE title_count>0`)!.n;
export const creatorByHandle = (h: string) => get<Creator>(`${CREATOR} WHERE c.handle=?`, h);
export const creatorOfUser = (id: number) => get<Creator>(`${CREATOR} WHERE c.user_id=?`, id);
export const searchCreators = (q: string) => {
  const f = fold(q).trim();
  return f ? all<Creator>(CREATOR).filter((c) => c.title_count > 0 && fold(`${c.name} ${c.country}`).includes(f)) : [];
};
export const followedCreators = (uid: number) =>
  all<Creator>(`${CREATOR} JOIN follows f ON f.creator_id=c.id WHERE f.user_id=? ORDER BY f.created_at DESC`, uid);

export const savedTitles = (uid: number, table: "watchlist" | "likes") =>
  all<Title>(`SELECT ${COLS} ${FROM} JOIN ${table} s ON s.title_id=t.id WHERE s.user_id=? AND ${LIVE} ORDER BY s.created_at DESC`, uid);
export type HistoryItem = Title & { position: number; duration: number; episode_id: number | null; episode_number: number | null };
export const history = (uid: number, limit = 60) =>
  all<HistoryItem>(`SELECT ${COLS},p.position,p.duration,p.episode_id,(SELECT number FROM episodes e WHERE e.id=p.episode_id) episode_number
    ${FROM} JOIN progress p ON p.title_id=t.id WHERE p.user_id=? AND ${LIVE} ORDER BY p.updated_at DESC LIMIT ?`, uid, limit);

const has = (table: string, col: string, uid: number | undefined, id: number) =>
  !!uid && !!get(`SELECT 1 x FROM ${table} WHERE user_id=? AND ${col}=?`, uid, id);
export const inList = (uid: number | undefined, id: number) => has("watchlist", "title_id", uid, id);
export const isLiked = (uid: number | undefined, id: number) => has("likes", "title_id", uid, id);
export const isFollowing = (uid: number | undefined, id: number) => has("follows", "creator_id", uid, id);
export const listIds = (uid: number | undefined) =>
  new Set(uid ? all<{ title_id: number }>("SELECT title_id FROM watchlist WHERE user_id=?", uid).map((r) => r.title_id) : []);
export const progressOf = (uid: number, id: number) =>
  get<{ position: number; duration: number; episode_id: number | null }>("SELECT * FROM progress WHERE user_id=? AND title_id=?", uid, id);

/** Takip edilen üreticilerin son 60 günde çıkan yapımları ve bölümleri. */
export const freshFromFollowed = (uid: number) =>
  all<Title & { fresh: string }>(`SELECT ${COLS},max(t.publish_at,coalesce((SELECT max(date(e.created_at)) FROM episodes e WHERE e.title_id=t.id AND e.video IS NOT NULL AND e.review='ok'),'')) fresh
    ${FROM} JOIN follows f ON f.creator_id=c.id WHERE f.user_id=? AND ${LIVE} AND fresh>date('now','-60 days') ORDER BY fresh DESC LIMIT 12`, uid);

export type Notice = Title & { ep: number | null; ep_number: number | null; is_episode: number; at: string; key: string; unread: boolean };
/** Takipten sonra çıkan yapımlar ve bölümler; her yapım için en yeni haber. */
export function notices(uid: number, limit = 30): Notice[] {
  const seen = new Set(all<{ key: string }>("SELECT key FROM seen WHERE user_id=?", uid).map((r) => r.key));
  return all<Notice>(`SELECT ${COLS},e.id ep,e.number ep_number,coalesce(date(e.created_at,'localtime')>t.publish_at,0) is_episode,max(t.publish_at,coalesce(date(e.created_at,'localtime'),'')) at,'t'||t.id||':'||coalesce(e.id,0) key
    ${FROM} JOIN follows f ON f.creator_id=c.id LEFT JOIN episodes e ON e.id=(SELECT max(x.id) FROM episodes x WHERE x.title_id=t.id AND x.video IS NOT NULL AND x.review='ok')
    WHERE f.user_id=? AND ${LIVE} AND (t.publish_at>=date(f.created_at,'localtime') OR e.created_at>=f.created_at) ORDER BY at DESC,t.id DESC LIMIT ?`, uid, limit).map((n) => ({ ...n, unread: !seen.has(n.key) }));
}

/** Bir videonun hazır kalite seçenekleri, yüksekten düşüğe. Tek seçenek varsa boş döner. */
export function qualities(src: string): { height: number; src: string }[] {
  const up = src.startsWith("/medya/") ? get<{ file: string; height: number | null }>("SELECT file,height FROM uploads WHERE file=?", src.slice(7)) : undefined;
  if (!up) return [];
  const less = all<{ height: number; file: string }>("SELECT height,file FROM renditions WHERE source=? ORDER BY height DESC", up.file).map((r) => ({ height: r.height, src: `/medya/${r.file}` }));
  return less.length && up.height ? [{ height: up.height, src }, ...less] : [];
}

/** Erişim ayarı "free" iken her şey açıktır. "plans" iken fragman ve ilk bölüm açık, kalanı ücretli plan ister. */
export type Gate = "ok" | "login" | "plan";
export function gate(user: User | null, title: Title, ep: Episode | null, trailer: boolean): Gate {
  if (setting("access") === "free" || trailer || user?.admin || (ep && ep.season === 1 && ep.number === 1)) return "ok";
  if (!user) return "login";
  return user.plan !== "free" || user.creator_id === title.creator_id ? "ok" : "plan";
}
