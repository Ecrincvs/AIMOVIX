import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { all, get, run, tx } from "./db";
import { setting, settingNumber } from "./settings";
import type { Episode, Title, User } from "./types";

type Session = { id: string; title_id: number; episode_id: number; viewer: string; day: string; started_at: number; last_at: number; seconds: number; max_position: number; duration: number; status: string };
const HOUR = 36e5;

/**
 * IP yalnızca güvenilen vekil sunucunun arkasında okunur (AIMOVIX_TRUST_PROXY=1); aksi hâlde istemci onu uydurabilir.
 * Günlük tuzla özetlenir, tuz iki gün sonra silinir: kayıttan IP'ye dönülemez.
 */
function ipHash(req: Request) {
  const ip = process.env.AIMOVIX_TRUST_PROXY === "1" ? req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() : "";
  if (!ip) return "";
  run("INSERT INTO daily_salt(day,salt) VALUES(date('now'),?) ON CONFLICT DO NOTHING", randomBytes(16).toString("hex"));
  run("DELETE FROM daily_salt WHERE day<date('now','-1 day')");
  const { salt } = get<{ salt: string }>("SELECT salt FROM daily_salt WHERE day=date('now')")!;
  return createHash("sha256").update(salt + ip).digest("hex").slice(0, 24);
}

export function startWatch(req: Request, user: User | null, guest: string, t: Title, ep: Episode | null, source: string) {
  const ip = ipHash(req), viewer = user ? `u${user.id}` : `m${guest}`, now = Date.now();
  if (get<{ n: number }>("SELECT count(*) n FROM watch_sessions WHERE viewer=? AND started_at>?", viewer, now - HOUR)!.n >= 120) return null;
  const id = randomUUID();
  run("INSERT INTO watch_sessions(id,title_id,episode_id,viewer,user_id,ip_hash,source,started_at,last_at,status) VALUES(?,?,?,?,?,?,?,?,?,?)",
    id, t.id, ep?.id ?? 0, viewer, user?.id ?? null, ip, /^[a-z0-9.-]{1,40}$/.test(source) ? source : "dogrudan", now, now,
    user?.owner_id === t.creator_id ? "own" : "ok");
  return id;
}

/**
 * Oynatıcının bildirdiği süreyi işler. Sunucunun ölçtüğü gerçek süreden fazlası sayılmaz;
 * aynı izleyicinin eş zamanlı oturumları da birlikte gerçek süreyi aşamaz.
 */
export function beat(id: string, user: User | null, guest: string, pos: number, dur: number, played: number): boolean {
  return tx(() => {
    const s = get<Session>("SELECT * FROM watch_sessions WHERE id=?", id), now = Date.now();
    if (!s || s.viewer !== (user ? `u${user.id}` : `m${guest}`) || now - s.started_at > 12 * HOUR) return false;
    const until = get<{ until: number }>("SELECT until FROM viewer_clock WHERE viewer=?", s.viewer)?.until ?? 0;
    const elapsed = (now - s.last_at) / 1000;
    let add = Math.max(0, Math.min(played, (now - Math.max(s.last_at, until)) / 1000, 60));
    const today = get<{ n: number }>("SELECT coalesce(sum(seconds),0) n FROM watch_sessions WHERE viewer=? AND title_id=? AND episode_id=? AND day=?", s.viewer, s.title_id, s.episode_id, s.day)!.n;
    add = Math.max(0, Math.min(add, settingNumber("rewatch_limit") * dur - today));
    const total = s.seconds + add;
    run("UPDATE watch_sessions SET last_at=?,seconds=?,max_position=max(max_position,?),duration=?,mismatches=mismatches+? WHERE id=?",
      now, total, Math.min(pos, dur), dur, played > elapsed + 5 ? 1 : 0, id);
    if (add > 0) run("INSERT INTO viewer_clock(viewer,until) VALUES(?,?) ON CONFLICT(viewer) DO UPDATE SET until=excluded.until", s.viewer, now);
    if (user) {
      run(`INSERT INTO progress(profile_id,title_id,episode_id,position,duration) VALUES(?,?,?,?,?)
        ON CONFLICT(profile_id,title_id) DO UPDATE SET episode_id=excluded.episode_id,position=excluded.position,duration=excluded.duration,updated_at=datetime('now')`,
        user.profile_id, s.title_id, s.episode_id || null, Math.min(pos, dur), dur);
      if (s.episode_id) run("INSERT INTO episode_progress(profile_id,episode_id,position,duration) VALUES(?,?,?,?) ON CONFLICT DO UPDATE SET position=excluded.position,duration=excluded.duration", user.profile_id, s.episode_id, Math.min(pos, dur), dur);
    }
    if (s.status === "ok" && total >= Math.min(settingNumber("view_seconds"), dur * 0.8))
      run("INSERT INTO views(title_id,episode_id,viewer) VALUES(?,?,?) ON CONFLICT DO NOTHING", s.title_id, s.episode_id, s.viewer);
    return true;
  });
}

// --- şüpheli izlenme
export type Rule = "hours" | "same_ip" | "new_accounts" | "mismatch";
let scanned = 0;
/** Son iki günü tarar. İşaretlenen oturumlar karar verilene kadar istatistikten çıkarılır, silinmez. */
export function scan(force = false) {
  if (!force && Date.now() - scanned < 6e5) return;
  scanned = Date.now();
  const W = "s.day>=date('now','-1 day') AND s.status='ok'";
  type Hit = { day: string; subject: string; title_id: number; n: number };
  const flag = (rule: Rule, hits: Hit[], match: string, pick: (h: Hit) => (string | number)[]) => {
    for (const h of hits) tx(() => {
      const r = run("INSERT INTO fraud_flags(rule,day,subject,title_id,evidence) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING", rule, h.day, h.subject, h.title_id, h.n);
      if (!r.changes) return;
      run(`INSERT INTO flag_sessions(flag_id,session_id) SELECT ?,s.id FROM watch_sessions s WHERE s.status='ok' AND ${match}`, Number(r.lastInsertRowid), ...pick(h));
      run("UPDATE watch_sessions SET status='review' WHERE id IN (SELECT session_id FROM flag_sessions WHERE flag_id=?)", Number(r.lastInsertRowid));
    });
  };
  flag("hours", all<Hit>(`SELECT s.day,s.viewer subject,0 title_id,sum(s.seconds)/3600 n FROM watch_sessions s WHERE ${W} GROUP BY s.day,s.viewer HAVING n>=?`, settingNumber("flag_hours")),
    "s.day=? AND s.viewer=?", (h) => [h.day, h.subject]);
  flag("same_ip", all<Hit>(`SELECT s.day,s.ip_hash subject,s.title_id,count(DISTINCT s.viewer) n FROM watch_sessions s WHERE ${W} AND s.ip_hash<>'' GROUP BY 1,2,3 HAVING n>=?`, settingNumber("flag_same_ip")),
    "s.day=? AND s.ip_hash=? AND s.title_id=?", (h) => [h.day, h.subject, h.title_id]);
  const fresh = "s.user_id IN (SELECT id FROM users WHERE date(created_at)=s.day)";
  flag("new_accounts", all<Hit>(`SELECT s.day,'' subject,s.title_id,count(DISTINCT s.user_id) n FROM watch_sessions s WHERE ${W} AND ${fresh} GROUP BY s.day,s.title_id HAVING n>=?`, settingNumber("flag_new_accounts")),
    `s.day=? AND s.title_id=? AND ${fresh}`, (h) => [h.day, h.title_id]);
  flag("mismatch", all<Hit>(`SELECT s.day,s.id subject,s.title_id,s.mismatches n FROM watch_sessions s WHERE ${W} AND s.mismatches>=3`), "s.id=?", (h) => [h.subject]);
}
export type Flag = { id: number; rule: Rule; day: string; title: string | null; evidence: number; status: "open" | "valid" | "invalid"; sessions: number; seconds: number };
export const flags = () => all<Flag>(`SELECT f.id,f.rule,f.day,f.evidence,f.status,(SELECT title FROM titles t WHERE t.id=f.title_id) title,count(s.id) sessions,coalesce(sum(s.seconds),0) seconds
  FROM fraud_flags f LEFT JOIN flag_sessions x ON x.flag_id=f.id LEFT JOIN watch_sessions s ON s.id=x.session_id GROUP BY f.id ORDER BY f.status='open' DESC,f.id DESC LIMIT 100`);
export function decide(id: number, valid: boolean) {
  const r = run("UPDATE fraud_flags SET status=? WHERE id=? AND status='open'", valid ? "valid" : "invalid", id);
  if (!r.changes) return false;
  run("UPDATE watch_sessions SET status=? WHERE status='review' AND id IN (SELECT session_id FROM flag_sessions WHERE flag_id=?)", valid ? "ok" : "invalid", id);
  // Geçersiz oturumun saydırdığı izlenme de düşülür (aynı gün geçerli başka oturumu yoksa).
  if (!valid) run(`DELETE FROM views WHERE id IN (SELECT v.id FROM views v JOIN watch_sessions s ON s.title_id=v.title_id AND s.episode_id=v.episode_id AND s.viewer=v.viewer AND s.day=v.day
    JOIN flag_sessions x ON x.session_id=s.id WHERE x.flag_id=? AND NOT EXISTS(SELECT 1 FROM watch_sessions o WHERE o.title_id=v.title_id AND o.episode_id=v.episode_id AND o.viewer=v.viewer AND o.day=v.day AND o.status='ok'))`, id);
  return true;
}

// --- üretici istatistikleri: yalnızca geçerli oturumlar
const OWN = "s.status='ok' AND s.seconds>0 AND s.title_id IN (SELECT t.id FROM titles t JOIN creators c ON c.id=t.creator_id WHERE c.user_id=?)";
export type Totals = { seconds: number; sessions: number; viewers: number; finished: number };
const SUM = "coalesce(sum(s.seconds),0) seconds,count(*) sessions,count(DISTINCT s.viewer) viewers,coalesce(sum(s.max_position>=s.duration*0.9),0) finished";
export const totals = (uid: number, title?: number) =>
  get<Totals>(`SELECT ${SUM} FROM watch_sessions s WHERE ${OWN} ${title ? "AND s.title_id=?" : ""}`, uid, ...(title ? [title] : []))!;
export const secondsByTitle = (uid: number) =>
  new Map(all<{ id: number; n: number }>(`SELECT s.title_id id,sum(s.seconds) n FROM watch_sessions s WHERE ${OWN} GROUP BY 1`, uid).map((r) => [r.id, r.n]));
export const byEpisode = (uid: number, title: number) =>
  new Map(all<Totals & { id: number }>(`SELECT s.episode_id id,${SUM} FROM watch_sessions s WHERE ${OWN} AND s.title_id=? GROUP BY 1`, uid, title).map((r) => [r.id, r]));
export const sources = (uid: number, title?: number) =>
  all<{ source: string; viewers: number }>(`SELECT s.source,count(DISTINCT s.viewer) viewers FROM watch_sessions s WHERE ${OWN} ${title ? "AND s.title_id=?" : ""} GROUP BY 1 ORDER BY 2 DESC LIMIT 8`, uid, ...(title ? [title] : []));
/** Son 28 günün geçerli izleme dakikası; boş günler sıfırdır. */
export function dailyMinutes(uid: number, title?: number, days = 28) {
  const m = new Map(all<{ day: string; n: number }>(`SELECT s.day,sum(s.seconds)/60 n FROM watch_sessions s WHERE ${OWN} AND s.day>date('now',?) ${title ? "AND s.title_id=?" : ""} GROUP BY 1`, uid, `-${days} days`, ...(title ? [title] : [])).map((r) => [r.day, r.n]));
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(Date.now() - (days - 1 - i) * 864e5).toISOString().slice(0, 10);
    return { day, n: Math.round((m.get(day) ?? 0) * 10) / 10 };
  });
}
/** Oturumların yüzde kaçı videonun her onda birine ulaştı. */
export function reach(uid: number, title: number) {
  const r = all<{ p: number }>(`SELECT min(1,s.max_position/s.duration) p FROM watch_sessions s WHERE ${OWN} AND s.title_id=? AND s.duration>0`, uid, title);
  return r.length ? Array.from({ length: 10 }, (_, i) => Math.round((r.filter((x) => x.p >= (i + 1) / 10 - 0.02).length / r.length) * 100)) : [];
}

// --- program
export type ProgramStatus = "interested" | "approved" | "rejected" | "suspended";
export const programOf = (creator: number) => get<{ status: ProgramStatus; note: string }>("SELECT status,note FROM creator_program WHERE creator_id=?", creator);
export const programOpen = () => setting("program") === "invite";
