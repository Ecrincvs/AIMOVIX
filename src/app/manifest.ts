import type { MetadataRoute } from "next";
import { messages } from "@/i18n";

export default function manifest(): MetadataRoute.Manifest {
  const m = messages("tr");
  return { name: m.brand, short_name: m.brand, description: m.metaDesc, lang: "tr", start_url: "/?kaynak=uygulama", scope: "/", display: "standalone", background_color: "#060a13", theme_color: "#060a13", categories: ["entertainment"],
    icons: [{ src: "/simge/192.png", sizes: "192x192", type: "image/png" }, { src: "/simge/512.png", sizes: "512x512", type: "image/png" }, { src: "/simge/512-dolgu.png", sizes: "512x512", type: "image/png", purpose: "maskable" }] };
}
