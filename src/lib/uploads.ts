import "server-only";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { get, run, UPLOAD_DIR } from "./db";

export const TYPES = {
  image: { max: 10 * 1024 ** 2, mimes: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as Record<string, string> },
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
  if (get("SELECT 1 x FROM titles WHERE ? IN (cover,backdrop,trailer,video) UNION SELECT 1 FROM episodes WHERE video=?", url, url)) return;
  run("DELETE FROM uploads WHERE file=?", file);
  await unlink(path.join(UPLOAD_DIR, file)).catch(() => {});
}
