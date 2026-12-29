"use server";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { audit } from "./admin";
import { currentUser } from "./auth";
import { get, run, tx } from "./db";
import { pinnedTitles } from "./queries";
import { setting, SETTINGS, validSetting, writeSetting, type SettingKey } from "./settings";
import { decide, programOf, programOpen } from "./watch";

async function needAdmin() {
  const u = await currentUser();
  if (!u?.admin) notFound();
  return u;
}
export type SaveState = { ok?: boolean; invalid?: boolean };
export async function saveSettings(_: SaveState, f: FormData): Promise<SaveState> {
  const u = await needAdmin();
  const next = (Object.keys(SETTINGS) as SettingKey[]).map((k) => [k, String(f.get(k) ?? "").trim()] as const);
  if (!next.every(([k, v]) => validSetting(k, v)) || (f.get("legal") === "ready" && !String(f.get("contact_email") ?? "").trim())) return { invalid: true };
  tx(() => {
    for (const [k, v] of next) {
      const old = setting(k);
      if (old === v) continue;
      writeSetting(k, v, u.id);
      audit(u, "setting", k, old, v);
    }
  });
  refresh();
  return { ok: true };
}
export async function setProgram(f: FormData) {
  const u = await needAdmin();
  const id = Number(f.get("id")), to = f.get("to"), note = String(f.get("note") ?? "").trim().slice(0, 300);
  if (to !== "approved" && to !== "rejected" && to !== "suspended") return;
  const c = get<{ name: string }>("SELECT name FROM creators WHERE id=? AND user_id IS NOT NULL", id);
  if (!c || (to === "approved" && !programOpen())) return;
  tx(() => {
    const old = programOf(id)?.status ?? "none";
    if (old === to) return;
    run("INSERT INTO creator_program(creator_id,status,note) VALUES(?,?,?) ON CONFLICT(creator_id) DO UPDATE SET status=excluded.status,note=excluded.note,updated_at=datetime('now')", id, to, note);
    audit(u, "program", c.name, old, to, note);
  });
  refresh();
}
export async function reviewFlag(f: FormData) {
  const u = await needAdmin();
  const id = Number(f.get("id")), valid = f.get("karar") === "valid";
  tx(() => { if (decide(id, valid)) audit(u, "flag", `#${id}`, "open", valid ? "valid" : "invalid"); });
  refresh();
}

// --- içerik denetimi
export async function reviewContent(f: FormData) {
  const u = await needAdmin();
  const id = Number(f.get("id")), ep = Number(f.get("bolum")) || 0, to = f.get("to"), note = String(f.get("note") ?? "").trim().slice(0, 300);
  if (to !== "ok" && to !== "blocked") return;
  tx(() => {
    const t = get<{ title: string; review: string }>("SELECT title,review FROM titles WHERE id=? AND archived_at IS NULL", id);
    const e = ep ? get<{ title: string; review: string }>("SELECT title,review FROM episodes WHERE id=? AND title_id=?", ep, id) : undefined;
    if (!t || (ep && !e)) return;
    if (ep) run("UPDATE episodes SET review=? WHERE id=?", to, ep);
    else {
      run("UPDATE titles SET review=?,review_note=? WHERE id=?", to, to === "blocked" ? note : "", id);
      if (to === "blocked") run("UPDATE reports SET status='closed' WHERE title_id=?", id);
      // Yapımla birlikte gelen ilk bölümler tek onayla açılır.
      if (to === "ok" && t.review === "pending") run("UPDATE episodes SET review='ok' WHERE title_id=? AND review='pending'", id);
    }
    audit(u, "content", e ? `${t.title}, ${e.title}` : t.title, (e ?? t).review, to, note);
  });
  refresh();
}
export async function closeReport(f: FormData) {
  const u = await needAdmin(), id = Number(f.get("id"));
  tx(() => {
    const t = get<{ title: string }>("SELECT t.title FROM reports r JOIN titles t ON t.id=r.title_id WHERE r.id=? AND r.status='open'", id);
    if (!t) return;
    run("UPDATE reports SET status='closed' WHERE id=?", id);
    audit(u, "content", t.title, "report", "closedReport");
  });
  refresh();
}
/** Ana sahne sırası: en üstteki ilk gösterilir, en çok 5 yapım. */
export async function editHero(f: FormData) {
  const u = await needAdmin(), id = Number(f.get("id")), op = f.get("op");
  tx(() => {
    const list = pinnedTitles().map((t) => t.id), at = list.indexOf(id);
    const t = get<{ title: string }>("SELECT title FROM titles WHERE id=? AND status='published' AND review='ok' AND archived_at IS NULL AND coalesce(backdrop,cover) IS NOT NULL", id);
    if (!t) return;
    if (op === "add" && at < 0 && list.length < 5) list.unshift(id);
    else if (op === "up" && at > 0) list.splice(at - 1, 2, id, list[at - 1]);
    else if (op === "remove" && at >= 0) list.splice(at, 1);
    else return;
    run("UPDATE titles SET featured=0 WHERE featured<>0");
    list.forEach((x, i) => run("UPDATE titles SET featured=? WHERE id=?", list.length - i, x));
    audit(u, "hero", t.title, "", op === "add" ? "heroAdd" : op === "up" ? "heroUp" : "heroRemove");
  });
  refresh();
}
