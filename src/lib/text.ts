const MAP: Record<string, string> = { ı: "i", ğ: "g", ü: "u", ş: "s", ö: "o", ç: "c" };

/** Türkçe karakterleri ve aksanları yok sayan arama biçimi: "Işık" ve "isik" aynı sonucu verir. */
export const fold = (s: string) =>
  s.toLocaleLowerCase("tr").replace(/[ığüşöç]/g, (c) => MAP[c]).normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export const slugify = (s: string) => fold(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
