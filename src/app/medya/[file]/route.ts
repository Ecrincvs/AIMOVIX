import { createReadStream } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { currentUser } from "@/lib/auth";
import { get, UPLOAD_DIR } from "@/lib/db";
import { gate, titleBySlug } from "@/lib/queries";
import type { Episode } from "@/lib/types";

export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const up = get<{ user_id: number; media: string; mime: string; size: number }>("SELECT * FROM uploads WHERE file=?", file);
  if (!up) return new Response(null, { status: 404 });

  if (up.media === "video") {
    const user = await currentUser();
    if (user?.id !== up.user_id) {
      const url = `/medya/${file}`;
      const ep = get<Episode>("SELECT * FROM episodes WHERE video=?", url) ?? null;
      const row = get<{ slug: string }>("SELECT slug FROM titles WHERE id=? OR trailer=? OR video=?", ep?.title_id ?? -1, url, url);
      const title = row && titleBySlug(row.slug, user);
      if (!title) return new Response(null, { status: 404 });
      if (gate(user, title, ep, title.trailer === url) !== "ok") return new Response(null, { status: 403 });
    }
  }
  const headers: Record<string, string> = {
    "Content-Type": up.mime, "Accept-Ranges": "bytes",
    "Cache-Control": up.media === "image" ? "public, max-age=31536000, immutable" : "private, max-age=3600",
  };
  let start = 0, end = up.size - 1, status = 200;
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (m && (m[1] || m[2])) {
    if (m[1]) { start = Number(m[1]); if (m[2]) end = Math.min(end, Number(m[2])); }
    else start = Math.max(0, up.size - Number(m[2]));
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${up.size}` } });
    status = 206;
    headers["Content-Range"] = `bytes ${start}-${end}/${up.size}`;
  }
  headers["Content-Length"] = String(end - start + 1);
  const body = Readable.toWeb(createReadStream(path.join(UPLOAD_DIR, file), { start, end })) as ReadableStream;
  return new Response(body, { status, headers });
}
