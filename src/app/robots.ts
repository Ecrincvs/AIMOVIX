import type { MetadataRoute } from "next";
import { isPublic, siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  if (!isPublic) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/profil", "/studyo", "/yonetim", "/izle/", "/ara"] }, sitemap: `${siteUrl}/sitemap.xml` };
}
