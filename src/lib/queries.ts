import "server-only";
import { all, get } from "./db";
import { distance, fold } from "./text";
import { setting } from "./settings";
import { KIDS_MATURITY, type Creator, type Episode, type Kind, type Profile, type Title, type User } from "./types";

const COLS = `t.id,t.slug,t.creator_id,t.kind,t.title,t.tagline,t.synopsis,t.genre,t.year,t.country,t.maturity,t.duration_min,
 t.cover,t.backdrop,t.trailer,t.video,t.lettering,t.focus_wide,t.focus_tight,t.featured,t.status,t.publish_at,t.subtitle,t.review,t.review_note,t.created_at,
 c.name creator_name,c.handle creator_handle,
 (SELECT count(*) FROM views v WHERE v.title_id=t.id) views,(SELECT count(*) FROM episodes e WHERE e.title_id=t.id AND e.review='ok') episode_count`;
const FROM = "FROM titles t JOIN creators c ON c.id=t.creator_id";
const LIVE = "t.status='published' AND t.publish_at<=date('now','localtime') AND t.archived_at IS NULL AND t.review='ok'";
/** Çocuk profilinde yalnızca uygun yaş sınırındaki yapımlar vardır. Her liste sorgusu bunu açıkça ister. */
type Kids = number | undefined;
const live = (kids: Kids) => (kids ? `${LIVE} AND t.maturity IN (${KIDS_MATURITY.map((x) => `'${x}'`).join()})` : LIVE);

export type Sort = "yeni" | "populer" | "ad";
const ORDER: Record<Sort, string> = {
  yeni: "t.publish_at DESC,t.id DESC", populer: "views DESC,t.publish_at DESC,t.id DESC", ad: "t.search",
};
type Filter = { kids: Kids; kind?: Kind; genre?: string; q?: string; creator?: number };
function where(o: Filter) {
  const w = [live(o.kids)], p: (string | number)[] = [];
  if (o.kind) { w.push("t.kind=?"); p.push(o.kind); }
  if (o.genre) { w.push("t.genre=?"); p.push(o.genre); }
  if (o.creator) { w.push("t.creator_id=?"); p.push(o.creator); }
  for (const word of o.q ? fold(o.q).split(/\s+/).filter(Boolean).slice(0, 8) : []) { w.push("instr(t.search,?)>0"); p.push(word); }
  return [w.join(" AND "), p] as const;
}
export function listTitles(o: Filter & { sort?: Sort; limit?: number; offset?: number }) {
  const [w, p] = where(o);
  return all<Title>(`SELECT ${COLS} ${FROM} WHERE ${w} ORDER BY ${ORDER[o.sort ?? "yeni"]} LIMIT ? OFFSET ?`, ...p, o.limit ?? 60, o.offset ?? 0);
}
export function countTitles(o: Filter) {
  const [w, p] = where(o);
  return get<{ n: number }>(`SELECT count(*) n ${FROM} WHERE ${w}`, ...p)!.n;
}
/** Son 30 günde gerçekten izlenenler. */
export const mostWatched = (limit: number, kids: Kids) =>
  all<Title & { recent: number }>(`SELECT ${COLS},(SELECT count(*) FROM views v WHERE v.title_id=t.id AND v.day>date('now','-30 days')) recent ${FROM} WHERE ${live(kids)} AND recent>0 ORDER BY recent DESC,t.publish_at DESC LIMIT ?`, limit);

/** Yazım hatasında en yakın yapımlar: her kelime, 4 harfe kadar 1, daha uzunsa 2 harf sapabilir. */
export function similarTitles(q: string, kids: Kids, limit = 12) {
  const words = fold(q).split(/\s+/).filter((w) => w.length > 2).slice(0, 6);
  if (!words.length) return [];
  const hits = all<{ id: number; search: string }>(`SELECT t.id,t.search ${FROM} WHERE ${live(kids)}`).map((t) => {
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
export const pinnedTitles = (kids?: number) => all<Title>(`SELECT ${COLS} ${FROM} WHERE ${live(kids)} AND t.featured>0 AND coalesce(t.backdrop,t.cover) IS NOT NULL ORDER BY t.featured DESC LIMIT 5`);
/** Panelden seçilen yapımlar; hiç seçilmemişse en yeni üç yapım. */
export function featuredTitles(kids: Kids) {
  const pinned = pinnedTitles(kids);
  return pinned.length ? pinned : listTitles({ kids, limit: 12 }).filter((t) => t.backdrop ?? t.cover).slice(0, 3);
}
/** Taslak, ileri tarihli ve incelemedeki içerik yalnızca sahibine ve yöneticiye görünür. */
export const titleBySlug = (slug: string, user: User | null) =>
  get<Title>(`SELECT ${COLS} ${FROM} WHERE t.slug=? AND ((${live(user?.kids)}) OR (t.archived_at IS NULL AND (c.user_id=? OR 1=?)))`, slug, user && !user.kids ? user.id : -1, user?.admin ? 1 : 0);
export const ownTitle = (id: number, userId: number) => get<Title>(`SELECT ${COLS} ${FROM} WHERE t.id=? AND c.user_id=? AND t.archived_at IS NULL`, id, userId);
export const ownTitles = (userId: number) => all<Title>(`SELECT ${COLS} ${FROM} WHERE c.user_id=? AND t.archived_at IS NULL ORDER BY t.id DESC`, userId);
export const manages = (user: User | null, t: { creator_id: number }) => !!user && (!!user.admin || user.creator_id === t.creator_id);
/** `every` yalnızca sahibi ve yönetici için: incelemedeki bölümler de gelir. */
export const episodesOf = (id: number, every = false) => all<Episode>(`SELECT * FROM episodes WHERE title_id=? ${every ? "" : "AND review='ok'"} ORDER BY season,number`, id);
export const genresOf = (kids: Kids, kind?: Kind) =>
  all<{ genre: string }>(`SELECT DISTINCT t.genre genre ${FROM} WHERE ${live(kids)} ${kind ? "AND t.kind=?" : ""}`, ...(kind ? [kind] : []))
    .map((r) => r.genre).sort((a, b) => a.localeCompare(b, "tr"));

const creatorSql = (kids?: number) => `SELECT c.*,(SELECT count(*) FROM follows f WHERE f.creator_id=c.id) followers,
 (SELECT count(*) FROM titles t WHERE t.creator_id=c.id AND ${live(kids)}) title_count FROM creators c`;
export const listCreators = (kids: Kids, limit = 60, offset = 0) => all<Creator>(`SELECT * FROM (${creatorSql(kids)}) WHERE title_count>0 ORDER BY title_count DESC,followers DESC,id LIMIT ? OFFSET ?`, limit, offset);
export const countCreators = (kids: Kids) => get<{ n: number }>(`SELECT count(*) n FROM (${creatorSql(kids)}) WHERE title_count>0`)!.n;
export const creatorByHandle = (h: string, kids?: number) => get<Creator>(`${creatorSql(kids)} WHERE c.handle=?`, h);
export const creatorOfUser = (id: number) => get<Creator>(`${creatorSql()} WHERE c.user_id=?`, id);
export const searchCreators = (q: string, kids: Kids) => {
  const f = fold(q).trim();
  return f ? all<Creator>(creatorSql(kids)).filter((c) => c.title_count > 0 && fold(`${c.name} ${c.country}`).includes(f)) : [];
};
export const followedCreators = (uid: number) =>
  all<Creator>(`${creatorSql()} JOIN follows f ON f.creator_id=c.id WHERE f.user_id=? ORDER BY f.created_at DESC`, uid);

// Liste, beğeni ve geçmiş profile; takip hesaba bağlıdır.
export const profilesOf = (uid: number) => all<Profile>("SELECT id,name,color,kids,pin_hash IS NOT NULL pin FROM profiles WHERE user_id=? ORDER BY id", uid);
type Who = Pick<User, "profile_id" | "kids">;
export const savedTitles = (u: Who, table: "watchlist" | "likes") =>
  all<Title>(`SELECT ${COLS} ${FROM} JOIN ${table} s ON s.title_id=t.id WHERE s.profile_id=? AND ${live(u.kids)} ORDER BY s.created_at DESC`, u.profile_id);
export type HistoryItem = Title & { position: number; duration: number; episode_id: number | null; episode_number: number | null };
export const history = (u: Who, limit = 60) =>
  all<HistoryItem>(`SELECT ${COLS},p.position,p.duration,p.episode_id,(SELECT number FROM episodes e WHERE e.id=p.episode_id) episode_number
    ${FROM} JOIN progress p ON p.title_id=t.id WHERE p.profile_id=? AND ${live(u.kids)} ORDER BY p.updated_at DESC LIMIT ?`, u.profile_id, limit);
export const DONE = 0.95;
const nextEpisode = (title: number, ep: number) =>
  get<{ id: number; number: number }>("SELECT id,number FROM episodes WHERE title_id=? AND review='ok' AND video IS NOT NULL AND (season,number)>(SELECT season,number FROM episodes WHERE id=?) ORDER BY season,number LIMIT 1", title, ep);
/** Yarım kalanlar; biten bölümün yerine dizinin sonraki bölümü gelir. */
export const resumeList = (u: Who, limit = 12) => history(u, 40).flatMap((h) => {
  if (h.position / h.duration < DONE) return [h];
  const n = h.episode_id && nextEpisode(h.id, h.episode_id);
  return n ? [{ ...h, position: 0, episode_id: n.id, episode_number: n.number }] : [];
}).slice(0, limit);

const has = (table: string, owner: string, col: string, who: number | undefined, id: number) =>
  !!who && !!get(`SELECT 1 x FROM ${table} WHERE ${owner}=? AND ${col}=?`, who, id);
export const inList = (pid: number | undefined, id: number) => has("watchlist", "profile_id", "title_id", pid, id);
export const isLiked = (pid: number | undefined, id: number) => has("likes", "profile_id", "title_id", pid, id);
export const isFollowing = (uid: number | undefined, id: number) => has("follows", "user_id", "creator_id", uid, id);
export const listIds = (pid: number | undefined) =>
  new Set(pid ? all<{ title_id: number }>("SELECT title_id FROM watchlist WHERE profile_id=?", pid).map((r) => r.title_id) : []);
type Point = { position: number; duration: number; episode_id: number | null };
/** İzlemeye nereden devam edileceği; son bölüm bittiyse sonraki bölümün başı. */
export function progressOf(pid: number, id: number): Point | undefined {
  const p = get<Point>("SELECT position,duration,episode_id FROM progress WHERE profile_id=? AND title_id=?", pid, id);
  const n = p?.episode_id && p.position / p.duration >= DONE ? nextEpisode(id, p.episode_id) : undefined;
  return n ? { position: 0, duration: p!.duration, episode_id: n.id } : p;
}
export const episodeProgress = (pid: number, title: number) =>
  new Map(all<{ id: number; position: number; duration: number }>("SELECT x.episode_id id,x.position,x.duration FROM episode_progress x JOIN episodes e ON e.id=x.episode_id WHERE x.profile_id=? AND e.title_id=?", pid, title).map((r) => [r.id, r]));

/** Beğeni, liste ve izlemelerdeki kategori ve üreticilere göre, henüz açılmamış yapımlar. */
export function forYou(u: Who, limit = 12) {
  const marks = all<{ id: number; genre: string; creator: number; w: number; opened: number }>(`SELECT t.id,t.genre,t.creator_id creator,x.w,x.opened FROM (
    SELECT title_id,3.0 w,0 opened FROM likes WHERE profile_id=?1 UNION ALL SELECT title_id,2,0 FROM watchlist WHERE profile_id=?1
    UNION ALL SELECT title_id,min(2,3*position/duration),1 FROM progress WHERE profile_id=?1) x JOIN titles t ON t.id=x.title_id`, u.profile_id);
  if (!marks.length) return [];
  const genre = new Map<string, number>(), maker = new Map<number, number>(), known = new Set(marks.map((m) => m.id));
  for (const m of marks) { genre.set(m.genre, (genre.get(m.genre) ?? 0) + m.w); maker.set(m.creator, (maker.get(m.creator) ?? 0) + m.w); }
  return listTitles({ kids: u.kids, sort: "populer", limit: 300 }).filter((t) => !known.has(t.id))
    .map((t, i) => ({ t, n: (genre.get(t.genre) ?? 0) + (maker.get(t.creator_id) ?? 0) * 0.6 - i / 1000 }))
    .filter((x) => x.n > 0.5).sort((a, b) => b.n - a.n).slice(0, limit).map((x) => x.t);
}

/** Takip edilen üreticilerin son 60 günde çıkan yapımları ve bölümleri. */
export const freshFromFollowed = (uid: number, kids: Kids) =>
  all<Title & { fresh: string }>(`SELECT ${COLS},max(t.publish_at,coalesce((SELECT max(date(e.created_at)) FROM episodes e WHERE e.title_id=t.id AND e.video IS NOT NULL AND e.review='ok'),'')) fresh
    ${FROM} JOIN follows f ON f.creator_id=c.id WHERE f.user_id=? AND ${live(kids)} AND fresh>date('now','-60 days') ORDER BY fresh DESC LIMIT 12`, uid);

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
