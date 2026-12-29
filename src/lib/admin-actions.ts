"use server";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { audit } from "./admin";
import { currentUser } from "./auth";
import { get, run, tx } from "./db";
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
  if (!next.every(([k, v]) => validSetting(k, v))) return { invalid: true };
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
