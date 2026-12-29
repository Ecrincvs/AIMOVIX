export type Kind = "series" | "film" | "mini";
export type Plan = "free" | "standard" | "premium";

export type Review = "ok" | "pending" | "blocked";
export type Title = {
  id: number; slug: string; creator_id: number; kind: Kind; title: string; tagline: string; synopsis: string;
  genre: string; year: number; country: string; maturity: string; duration_min: number;
  cover: string | null; backdrop: string | null; trailer: string | null; video: string | null;
  lettering: string; focus_wide: number; focus_tight: number; featured: number; status: "draft" | "published"; publish_at: string; created_at: string;
  subtitle: string | null; review: Review; review_note: string;
  creator_name: string; creator_handle: string; views: number; episode_count: number;
};
export type Episode = {
  id: number; title_id: number; season: number; number: number; title: string; synopsis: string;
  duration_min: number; video: string | null; subtitle: string | null; review: Review;
};
export type Creator = {
  id: number; user_id: number | null; handle: string; name: string; country: string; bio: string;
  followers: number; title_count: number;
};
export type User = { id: number; name: string; email: string; plan: Plan; creator_id: number | null; creator_handle: string | null; admin: number; verified: number; mail_news: number };

export const KINDS: Kind[] = ["series", "film", "mini"];
export const PLANS: Plan[] = ["free", "standard", "premium"];
export const GENRES = [
  "Aksiyon", "Animasyon", "Belgesel", "Bilim Kurgu", "Dram", "Fantastik", "Gerilim", "Komedi", "Macera", "Romantik", "Suç", "Tarih",
] as const;
export const MATURITY = ["Genel", "7+", "13+", "16+", "18+"] as const;
export const REASONS = ["telif", "cocuk", "cinsel", "siddet", "kisilik", "yaniltici", "diger"] as const;
export const kindPath: Record<Kind, string> = { series: "/diziler", film: "/filmler", mini: "/mini-diziler" };
