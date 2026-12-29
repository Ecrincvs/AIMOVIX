import type { MetadataRoute } from "next";
import { listCreators, listTitles } from "@/lib/queries";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...["", "/diziler", "/filmler", "/mini-diziler", "/ureticiler"].map((p) => ({ url: siteUrl + p })),
    ...listTitles({ limit: 20000 }).map((t) => ({ url: `${siteUrl}/icerik/${t.slug}`, lastModified: t.publish_at })),
    ...listCreators(20000).filter((c) => c.title_count > 0).map((c) => ({ url: `${siteUrl}/uretici/${c.handle}` })),
  ];
}
