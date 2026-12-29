import "server-only";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readdirSync } from "node:fs";
import { rename, stat, statfs, unlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { messages } from "@/i18n";
import { all, DATA_DIR, get, run, UPLOAD_DIR } from "./db";
import { mailOn, sendMail } from "./mail";
import { notices } from "./queries";
import { siteUrl } from "./site";
import { removeUpload } from "./uploads";

const GB = 1024 ** 3;
export const freeBytes = async () => { const s = await statfs(UPLOAD_DIR); return s.bavail * s.bsize; };

/** Günde bir veritabanı yedeği; son 7 günlük yedek kalır. Yüklenen videolar dahil değildir. */
function backup() {
  const dir = path.join(DATA_DIR, "yedekler"), name = `gunluk-${new Date().toLocaleDateString("sv")}.db`;
  mkdirSync(dir, { recursive: true });
  const old = readdirSync(dir).filter((f) => /^gunluk-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort();
  if (!old.includes(name)) { run("VACUUM INTO ?", path.join(dir, name)); old.push(name); }
  return Promise.all(old.slice(0, -7).map((f) => unlink(path.join(dir, f)).catch(() => {})));
}
/** Forma eklenip kaydedilmeyen dosyalar bir gün sonra silinir. */
async function orphans() {
  for (const u of all<{ url: string }>("SELECT '/medya/'||file url FROM uploads WHERE keep=0 AND created_at<datetime('now','-1 day')")) await removeUpload(u.url);
}

const exec = (cmd: string, args: string[]) => new Promise<string | null>((ok) => {
  const p = spawn(cmd, args, { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] });
  let out = "";
  p.stdout.on("data", (d) => { out += d; });
  p.on("error", () => ok(null));
  p.on("close", (c) => ok(c === 0 ? out : null));
  if (p.pid) try { os.setPriority(p.pid, os.constants.priority.PRIORITY_LOW); } catch { /* öncelik düşürülemese de iş sürer */ }
});
let ffmpeg: boolean | undefined;
const hasFfmpeg = async () => (ffmpeg ??= (await exec("ffprobe", ["-version"])) !== null && (await exec("ffmpeg", ["-version"])) !== null);
// Yüklenen dosya yalnızca bildirilen kapsayıcı olarak ve yalnızca diskten okunur.
const inputOf = (u: { file: string; mime: string }) => ["-protocol_whitelist", "file", "-f", u.mime === "video/mp4" ? "mov" : "matroska", "-i", path.join(UPLOAD_DIR, u.file)];
/** Görseli olmayan bölümlere videodan bir kare alır. Her video bir kez denenir. */
async function stills() {
  if (!(await hasFfmpeg())) return;
  for (;;) {
    const u = get<{ file: string; mime: string; user_id: number }>("SELECT file,mime,user_id FROM uploads u WHERE media='video' AND framed=0 AND EXISTS(SELECT 1 FROM episodes e WHERE e.video='/medya/'||u.file AND e.still IS NULL) LIMIT 1");
    if (!u || (await freeBytes()) < GB) return;
    const length = Number((await exec("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", ...inputOf(u)]))?.trim()) || 0;
    const file = `${randomUUID()}.jpg`, full = path.join(UPLOAD_DIR, file);
    const done = await exec("ffmpeg", ["-v", "error", "-y", "-ss", String(length * 0.3), ...inputOf(u), "-frames:v", "1", "-vf", "scale='min(960,iw)':-2", "-q:v", "4", "-f", "image2", "-update", "1", full]);
    const size = done === null ? 0 : await stat(full).then((s) => s.size, () => 0);
    run("UPDATE uploads SET framed=1 WHERE file=?", u.file);
    if (!size) { await unlink(full).catch(() => {}); continue; }
    run("INSERT INTO uploads(file,user_id,media,mime,size) SELECT ?,id,'image','image/jpeg',? FROM users WHERE id=?", file, size, u.user_id);
    run("UPDATE episodes SET still=?,still_auto=1 WHERE video=? AND still IS NULL", `/medya/${file}`, `/medya/${u.file}`);
    await removeUpload(get("SELECT 1 x FROM episodes WHERE still=?", `/medya/${file}`) ? null : `/medya/${file}`);
  }
}
/** Yayındaki videoların 720p ve 480p kopyalarını tek tek, düşük öncelikle hazırlar. ffmpeg yoksa video özgün hâliyle oynar. */
async function transcode() {
  if (!(await hasFfmpeg())) return;
  for (;;) {
    const u = get<{ file: string; mime: string; size: number }>(`SELECT file,mime,size FROM uploads u WHERE media='video' AND height IS NULL
      AND (EXISTS(SELECT 1 FROM titles t WHERE t.video='/medya/'||u.file) OR EXISTS(SELECT 1 FROM episodes e WHERE e.video='/medya/'||u.file)) LIMIT 1`);
    if (!u || (await freeBytes()) < u.size + 2 * GB) return;
    const input = inputOf(u);
    const h = Number((await exec("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=height", "-of", "csv=p=0", ...input]))?.trim().split(/\s/)[0]) || 0;
    for (const to of [720, 480].filter((x) => x < h)) {
      const file = `${randomUUID()}.mp4`, full = path.join(UPLOAD_DIR, file), part = `${full}.part`;
      const done = await exec("ffmpeg", ["-v", "error", "-y", "-threads", "2", ...input, "-map", "0:v:0", "-map", "0:a:0?", "-vf", `scale=-2:${to}`, "-c:v", "libx264", "-threads", "2", "-preset", "veryfast",
        "-crf", "24", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-f", "mp4", part]);
      if (done === null || !get("SELECT 1 x FROM uploads WHERE file=?", u.file)) { await unlink(part).catch(() => {}); continue; }
      await rename(part, full);
      run("INSERT OR REPLACE INTO renditions(source,height,file,size) VALUES(?,?,?,?)", u.file, to, file, (await stat(full)).size);
    }
    run("UPDATE uploads SET height=? WHERE file=?", h, u.file);
  }
}

/** İsteyen ve adresini doğrulamış üyelere, henüz görmedikleri yeni yapımları tek e-postada bildirir. */
async function news() {
  if (!mailOn()) return;
  const m = messages("tr").mail;
  for (const u of all<{ id: number; email: string; unsub: string | null }>("SELECT id,email,unsub FROM users WHERE mail_news=1 AND email_verified_at IS NOT NULL")) {
    const items = notices(u.id).filter((n) => n.unread && !get("SELECT 1 x FROM mailed WHERE user_id=? AND key=?", u.id, n.key));
    if (!items.length) continue;
    const code = u.unsub ?? randomBytes(24).toString("base64url");
    if (!u.unsub) run("UPDATE users SET unsub=? WHERE id=?", code, u.id);
    const lines = items.map((n) => `${n.title}: ${n.is_episode ? m.newEpisode(n.ep_number!) : m.newTitle}\n${siteUrl}/icerik/${n.slug}?kaynak=eposta`);
    if (await sendMail(u.email, m.newsSubject, `${lines.join("\n\n")}\n\n${m.unsub}\n${siteUrl}/bildirim-iptal?kod=${code}`))
      for (const n of items) run("INSERT OR IGNORE INTO mailed(user_id,key) VALUES(?,?)", u.id, n.key);
  }
}

const g = globalThis as unknown as { __aimovixKeeper?: boolean };
export function startHousekeeping() {
  if (g.__aimovixKeeper) return;
  g.__aimovixKeeper = true;
  const every = (ms: number, first: number, name: string, job: () => unknown) => {
    const go = async () => {
      try { await job(); } catch (e) { console.error(`Bakım işi tamamlanamadı (${name}):`, e); }
      setTimeout(go, ms).unref();
    };
    setTimeout(go, first).unref();
  };
  every(36e5, 5000, "yedek", backup);
  every(36e5, 30000, "kullanılmayan dosyalar", orphans);
  every(3e4, 6000, "bölüm görselleri", stills);
  every(3e4, 10000, "video kopyaları", transcode);
  every(9e5, 60000, "bildirim e-postaları", news);
}
