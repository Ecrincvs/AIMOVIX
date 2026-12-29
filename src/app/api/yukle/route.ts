import { randomUUID } from "node:crypto";
import { open, unlink } from "node:fs/promises";
import path from "node:path";
import { currentUser } from "@/lib/auth";
import { run, UPLOAD_DIR } from "@/lib/db";
import { creatorOfUser } from "@/lib/queries";
import { signatureOk, TYPES } from "@/lib/uploads";

const fail = (error: string, status: number) => Response.json({ error }, { status });

/** Dosyayı ham gövde olarak alır ve belleğe toplamadan diske yazar. */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user || !creatorOfUser(user.id)) return fail("session", 401);
  const media = new URL(req.url).searchParams.get("tur") === "image" ? "image" : "video";
  const mime = req.headers.get("content-type") ?? "";
  const { max, mimes } = TYPES[media];
  if (!Object.hasOwn(mimes, mime) || !req.body) return fail("fileType", 415);
  if (Number(req.headers.get("content-length") ?? 0) > max) return fail("fileSize", 413);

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
      if (size > max) { error = ["fileSize", 413]; break; }
      await out.writeFile(chunk);
    }
    if (!error && head.length < 16) error = ["fileType", 415];
  } catch {
    error = ["upload", 400];
  }
  await out.close();
  if (error) {
    await unlink(full).catch(() => {});
    return fail(...error);
  }
  run("INSERT INTO uploads(file,user_id,media,mime,size) VALUES(?,?,?,?,?)", file, user.id, media, mime, size);
  return Response.json({ url: `/medya/${file}` });
}
