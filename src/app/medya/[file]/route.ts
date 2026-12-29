import { createReadStream } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { currentUser } from "@/lib/auth";
import { get, UPLOAD_DIR } from "@/lib/db";
import { gate, manages, titleBySlug } from "@/lib/queries";
import type { Episode } from "@/lib/types";

export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const copy = get<{ source: string; size: number }>("SELECT source,size FROM renditions WHERE file=?", file);
  const source = copy?.source ?? file;
  const up = get<{ user_id: number; media: string; mime: string; size: number }>("SELECT * FROM uploads WHERE file=?", source);
  if (!up) return new Response(null, { status: 404 });

  if (copy) { up.size = copy.size; up.mime = "video/mp4"; }

  if (up.media !== "image") {
    const user = await currentUser();
    if (user?.id !== up.user_id || user.kids) {
      const url = `/medya/${source}`;
      const ep = get<Episode>("SELECT * FROM episodes WHERE ? IN (video,subtitle)", url) ?? null;
      const row = get<{ slug: string }>("SELECT slug FROM titles WHERE id=? OR ? IN (trailer,video,subtitle)", ep?.title_id ?? -1, url);
      const title = row && titleBySlug(row.slug, user);
      if (!title || (ep && ep.review !== "ok" && !manages(user, title))) return new Response(null, { status: 404 });
      if (gate(user, title, ep, title.trailer === url) !== "ok") return new Response(null, { status: 403 });
    }
  }
  const headers: Record<string, string> = {
    "Content-Type": up.media === "text" ? "text/vtt; charset=utf-8" : up.mime, "Accept-Ranges": "bytes",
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
