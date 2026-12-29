import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { UPLOAD_DIR } from "@/lib/db";
import { titleBySlug } from "@/lib/queries";

/** Sosyal medya önizlemesi: 1200 × 630 JPEG (birçok uygulama WebP göstermez). */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const t = titleBySlug((await params).slug, null);
  const src = t?.backdrop ?? t?.cover;
  if (!t || !src) return new Response(null, { status: 404 });
  const file = src.startsWith("/medya/") ? path.join(UPLOAD_DIR, path.basename(src)) : path.join(process.cwd(), "public", "art", path.basename(src));
  const img = sharp(await readFile(file)).rotate();
  const { width = 1200, height = 630 } = await img.metadata();
  const w = Math.min(width, Math.round((height * 1200) / 630)), h = Math.min(height, Math.round((width * 630) / 1200));
  const out = await img.extract({ left: Math.round(((width - w) * t.focus_tight) / 100), top: Math.round((height - h) * 0.4), width: w, height: h }).resize(1200, 630).jpeg({ quality: 82 }).toBuffer();
  return new Response(new Uint8Array(out), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" } });
}
