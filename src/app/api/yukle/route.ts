import { randomUUID } from "node:crypto";
import { open, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { currentUser } from "@/lib/auth";
import { get, run, UPLOAD_DIR } from "@/lib/db";
import { creatorOfUser } from "@/lib/queries";
import { freeBytes } from "@/lib/housekeeping";
import { mailOn } from "@/lib/mail";
import { settingNumber } from "@/lib/settings";
import { signatureOk, toVtt, TYPES } from "@/lib/uploads";

/** Aynı anda süren yükleme sayısı; kota denetimi yarış durumunda aşılmasın diye sınırlıdır. */
const active = new Map<number, number>();
const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Dosyayı ham gövde olarak alır ve belleğe toplamadan diske yazar. */
export async function POST(req: Request) {
  const signed = await currentUser(), user = signed?.kids ? null : signed;
  if (!user || !creatorOfUser(user.id)) return fail("session", 401);
  if (mailOn() && !user.verified) return fail("verify", 403);
  const tur = new URL(req.url).searchParams.get("tur");
  const media = tur === "image" || tur === "text" ? tur : "video";
  const mime = req.headers.get("content-type") ?? "";
  const { max: cap, mimes } = TYPES[media];
  const used = get<{ size: number; today: number }>(`SELECT coalesce(sum(u.size+(SELECT coalesce(sum(r.size),0) FROM renditions r WHERE r.source=u.file)),0) size,
    coalesce(sum(u.created_at>datetime('now','-1 day')),0) today FROM uploads u WHERE u.user_id=?`, user.id)!;
  const free = await freeBytes();
  const left = settingNumber("upload_quota_gb") * 1024 ** 3 - used.size, room = free - 1024 ** 3;
  if (used.today >= settingNumber("upload_daily") || (active.get(user.id) ?? 0) >= 4) return fail("uploadLimit", 429);
  const max = Math.min(cap, left, room);
  if (!Object.hasOwn(mimes, mime) || !req.body) return fail("fileType", 415);
  if (Number(req.headers.get("content-length") ?? 0) > max) return fail(max === cap ? "fileSize" : room < left ? "diskFull" : "quota", 413);
  if (max <= 0) return fail(room < left ? "diskFull" : "quota", 413);

  if (media === "text") {
    const vtt = Number(req.headers.get("content-length") ?? Infinity) <= cap ? toVtt(await req.text()) : null;
    if (!vtt) return fail("subtitle", 415);
    const name = `${randomUUID()}.vtt`;
    await writeFile(path.join(UPLOAD_DIR, name), vtt);
    run("INSERT INTO uploads(file,user_id,media,mime,size) VALUES(?,?,?,?,?)", name, user.id, media, mime, Buffer.byteLength(vtt));
    return Response.json({ url: `/medya/${name}` });
  }
  active.set(user.id, (active.get(user.id) ?? 0) + 1);

  const file = `${randomUUID()}.${mimes[mime]}`;
  const full = path.join(UPLOAD_DIR, file);
  const out = await open(full, "wx");
  let size = 0, head = Buffer.alloc(0), error: [string, number] | null = null;
  try {
    for await (const chunk of req.body as unknown as AsyncIterable<Uint8Array>) {
      if (head.length < 16) {
        head = Buffer.concat([head, chunk]).subarray(0, 16);
        if (head.length >= 16 && !signatureOk(mime, head)) { error = ["fileType", 415]; break; }
      }
      size += chunk.length;
      if (size > max) { error = [max === cap ? "fileSize" : "quota", 413]; break; }
      await out.writeFile(chunk);
    }
    if (!error && head.length < 16) error = ["fileType", 415];
  } catch {
    error = ["upload", 400];
  }
  await out.close();
  active.set(user.id, active.get(user.id)! - 1);
  if (error) {
    await unlink(full).catch(() => {});
    return fail(...error);
  }
  run("INSERT INTO uploads(file,user_id,media,mime,size) VALUES(?,?,?,?,?)", file, user.id, media, mime, size);
  return Response.json({ url: `/medya/${file}` });
}
