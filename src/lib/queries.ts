import "server-only";
import { all, get } from "./db";
import { fold } from "./text";
import { setting } from "./settings";
import type { Creator, Episode, Kind, Title, User } from "./types";

const COLS = `t.id,t.slug,t.creator_id,t.kind,t.title,t.tagline,t.synopsis,t.genre,t.year,t.country,t.maturity,t.duration_min,
 t.cover,t.backdrop,t.trailer,t.video,t.lettering,t.focus_wide,t.focus_tight,t.featured,t.status,t.publish_at,t.created_at,
 c.name creator_name,c.handle creator_handle,
 (SELECT count(*) FROM views v WHERE v.title_id=t.id) views,(SELECT count(*) FROM episodes e WHERE e.title_id=t.id) episode_count`;
const FROM = "FROM titles t JOIN creators c ON c.id=t.creator_id";
const LIVE = "t.status='published' AND t.publish_at<=date('now','localtime') AND t.archived_at IS NULL";

export type Sort = "yeni" | "populer" | "ad";
const ORDER: Record<Sort, string> = {
  yeni: "t.publish_at DESC,t.id DESC", populer: "views DESC,t.demo_rank DESC,t.id", ad: "t.search",
};
export function listTitles(o: { kind?: Kind; genre?: string; q?: string; creator?: number; sort?: Sort; limit?: number } = {}) {
  const w = [LIVE], p: (string | number)[] = [];
  if (o.kind) { w.push("t.kind=?"); p.push(o.kind); }
  if (o.genre) { w.push("t.genre=?"); p.push(o.genre); }
  if (o.creator) { w.push("t.creator_id=?"); p.push(o.creator); }
  for (const word of o.q ? fold(o.q).split(/\s+/).filter(Boolean).slice(0, 8) : []) { w.push("instr(t.search,?)>0"); p.push(word); }
  return all<Title>(`SELECT ${COLS} ${FROM} WHERE ${w.join(" AND ")} ORDER BY ${ORDER[o.sort ?? "yeni"]} LIMIT ?`, ...p, o.limit ?? 60);
}
export const featuredTitles = () => all<Title>(`SELECT ${COLS} ${FROM} WHERE ${LIVE} AND t.featured>0 ORDER BY t.featured DESC LIMIT 5`);
/** Taslak ve ileri tarihli içerik yalnızca sahibine görünür. */
export const titleBySlug = (slug: string, user: User | null) =>
  get<Title>(`SELECT ${COLS} ${FROM} WHERE t.slug=? AND ((${LIVE}) OR (c.user_id=? AND t.archived_at IS NULL))`, slug, user?.id ?? -1);
export const ownTitle = (id: number, userId: number) => get<Title>(`SELECT ${COLS} ${FROM} WHERE t.id=? AND c.user_id=? AND t.archived_at IS NULL`, id, userId);
export const ownTitles = (userId: number) => all<Title>(`SELECT ${COLS} ${FROM} WHERE c.user_id=? AND t.archived_at IS NULL ORDER BY t.id DESC`, userId);
export const episodesOf = (id: number) => all<Episode>("SELECT * FROM episodes WHERE title_id=? ORDER BY season,number", id);
export const genresOf = (kind?: Kind) =>
  all<{ genre: string }>(`SELECT DISTINCT t.genre genre ${FROM} WHERE ${LIVE} ${kind ? "AND t.kind=?" : ""}`, ...(kind ? [kind] : []))
    .map((r) => r.genre).sort((a, b) => a.localeCompare(b, "tr"));

const CREATOR = `SELECT c.*,(SELECT count(*) FROM follows f WHERE f.creator_id=c.id) followers,
 (SELECT count(*) FROM titles t WHERE t.creator_id=c.id AND ${LIVE}) title_count FROM creators c`;
export const listCreators = (limit = 60) => all<Creator>(`${CREATOR} ORDER BY title_count DESC,followers DESC,c.id LIMIT ?`, limit);
export const creatorByHandle = (h: string) => get<Creator>(`${CREATOR} WHERE c.handle=?`, h);
export const creatorOfUser = (id: number) => get<Creator>(`${CREATOR} WHERE c.user_id=?`, id);
export const searchCreators = (q: string) => {
  const f = fold(q).trim();
  return f ? all<Creator>(CREATOR).filter((c) => fold(`${c.name} ${c.country}`).includes(f)) : [];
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
  all<Title & { fresh: string }>(`SELECT ${COLS},max(t.publish_at,coalesce((SELECT max(date(e.created_at)) FROM episodes e WHERE e.title_id=t.id AND e.video IS NOT NULL),'')) fresh
    ${FROM} JOIN follows f ON f.creator_id=c.id WHERE f.user_id=? AND ${LIVE} AND fresh>date('now','-60 days') ORDER BY fresh DESC LIMIT 12`, uid);

/** Erişim ayarı "free" iken her şey açıktır. "plans" iken fragman ve ilk bölüm açık, kalanı ücretli plan ister. */
export type Gate = "ok" | "login" | "plan";
export function gate(user: User | null, title: Title, ep: Episode | null, trailer: boolean): Gate {
  if (setting("access") === "free" || trailer || (ep && ep.season === 1 && ep.number === 1)) return "ok";
  if (!user) return "login";
  return user.plan !== "free" || user.creator_id === title.creator_id ? "ok" : "plan";
}
