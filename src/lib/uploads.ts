import "server-only";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { all, get, run, UPLOAD_DIR } from "./db";

export const TYPES = {
  image: { max: 10 * 1024 ** 2, mimes: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as Record<string, string> },
  text: { max: 2 * 1024 ** 2, mimes: { "text/vtt": "vtt" } as Record<string, string> },
  video: { max: 2 * 1024 ** 3, mimes: { "video/mp4": "mp4", "video/webm": "webm" } as Record<string, string> },
};
/** Dosyanın ilk baytları bildirilen türle uyuşuyor mu? */
export function signatureOk(mime: string, b: Buffer) {
  const at = (o: number, s: string) => b.subarray(o, o + s.length).toString("latin1") === s;
  switch (mime) {
    case "image/jpeg": return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    case "image/png": return at(1, "PNG");
    case "image/webp": return at(0, "RIFF") && at(8, "WEBP");
    case "video/mp4": return at(4, "ftyp");
    case "video/webm": return b.readUInt32BE(0) === 0x1a45dfa3;
    default: return false;
  }
}
/** Hiçbir yapımın kullanmadığı yüklemeyi diskten ve kayıttan siler. */
export async function removeUpload(url: string | null) {
  if (!url?.startsWith("/medya/")) return;
  const file = url.slice(7);
  if (!get("SELECT 1 x FROM uploads WHERE file=?", file)) return;
  if (get("SELECT 1 x FROM titles WHERE ? IN (cover,backdrop,trailer,video,subtitle) UNION SELECT 1 FROM episodes WHERE ? IN (video,subtitle,still)", url, url)) return;
  const copies = all<{ file: string }>("SELECT file FROM renditions WHERE source=?", file);
  run("DELETE FROM uploads WHERE file=?", file);
  for (const f of [file, ...copies.map((c) => c.file)]) await unlink(path.join(UPLOAD_DIR, f)).catch(() => {});
}

/** SRT ya da VTT altyazıyı temiz VTT'ye çevirir; zamanlı satır yoksa null döner. */
export function toVtt(raw: string): string | null {
  const TIME = /^\s*((?:\d{1,3}:)?\d{1,2}:\d{2}[.,]\d{1,3})\s*-->\s*((?:\d{1,3}:)?\d{1,2}:\d{2}[.,]\d{1,3})/;
  const fix = (t: string) => { const [a, ms] = t.replace(",", ".").split("."); return `${a.split(":").map((x) => x.padStart(2, "0")).join(":")}.${ms.padEnd(3, "0")}`; };
  const cues: string[] = [];
  for (const block of raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split(/\n\s*\n/)) {
    const lines = block.split("\n"), at = lines.findIndex((l) => TIME.test(l));
    if (at < 0) continue;
    const m = TIME.exec(lines[at])!, text = lines.slice(at + 1).map((l) => l.replace(/<(?!\/?[ibu]>)[^>]*>/g, "").replace(/-->/g, "→").trim()).filter(Boolean);
    if (text.length) cues.push(`${fix(m[1])} --> ${fix(m[2])}\n${text.join("\n")}`);
  }
  return cues.length ? `WEBVTT\n\n${cues.join("\n\n")}\n` : null;
}
