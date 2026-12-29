import "server-only";
import { all, get, run } from "./db";
import type { User } from "./types";
import type { ProgramStatus } from "./watch";

export const audit = (u: User, action: "setting" | "program" | "flag", target: string, old: string, now: string, note = "") =>
  run("INSERT INTO audit_log(user_id,user_name,action,target,old,new,note) VALUES(?,?,?,?,?,?,?)", u.id, u.name, action, target, old, now, note);
export type Log = { id: number; at: string; user_name: string; action: "setting" | "program" | "flag" | "role"; target: string; old: string; new: string; note: string };
export const auditLog = () => all<Log>("SELECT * FROM audit_log ORDER BY id DESC LIMIT 200");

const n = (sql: string) => get<{ n: number }>(sql)!.n;
const OK = "status='ok' AND seconds>0";
export function overview() {
  const now = `SELECT DISTINCT viewer FROM watch_sessions WHERE ${OK} AND day>date('now','-7 days')`;
  const viewers = n(`SELECT count(*) n FROM (${now})`);
  const back = n(`SELECT count(*) n FROM (${now}) WHERE viewer IN (SELECT viewer FROM watch_sessions WHERE ${OK} AND day<=date('now','-7 days') AND day>date('now','-14 days'))`);
  return {
    users: n("SELECT count(*) n FROM users"), creators: n("SELECT count(*) n FROM creators WHERE user_id IS NOT NULL"),
    works: n("SELECT count(*) n FROM titles WHERE status='published' AND archived_at IS NULL AND publish_at<=date('now','localtime')"),
    seconds: n(`SELECT coalesce(sum(seconds),0) n FROM watch_sessions WHERE ${OK} AND day>date('now','-7 days')`), viewers, returning: viewers ? Math.round((back / viewers) * 100) : null,
    newUsers: n("SELECT count(*) n FROM users WHERE created_at>datetime('now','-7 days')"),
    flags: n("SELECT count(*) n FROM fraud_flags WHERE status='open'"), interested: n("SELECT count(*) n FROM creator_program WHERE status='interested'"),
    sources: all<{ source: string; viewers: number }>(`SELECT source,count(DISTINCT viewer) viewers FROM watch_sessions WHERE ${OK} AND day>date('now','-7 days') GROUP BY 1 ORDER BY 2 DESC LIMIT 8`),
  };
}
export type AdminCreator = { id: number; name: string; handle: string; works: number; followers: number; seconds: number; status: ProgramStatus | null };
export const adminCreators = () => all<AdminCreator>(`SELECT c.id,c.name,c.handle,p.status,(SELECT count(*) FROM titles t WHERE t.creator_id=c.id AND t.archived_at IS NULL) works,
  (SELECT count(*) FROM follows f WHERE f.creator_id=c.id) followers,(SELECT coalesce(sum(s.seconds),0) FROM watch_sessions s JOIN titles t ON t.id=s.title_id WHERE t.creator_id=c.id AND s.status='ok') seconds
  FROM creators c LEFT JOIN creator_program p ON p.creator_id=c.id WHERE c.user_id IS NOT NULL ORDER BY p.status='interested' DESC,seconds DESC LIMIT 500`);
