const MAP: Record<string, string> = { ı: "i", ğ: "g", ü: "u", ş: "s", ö: "o", ç: "c" };

/** Türkçe karakterleri ve aksanları yok sayan arama biçimi: "Işık" ve "isik" aynı sonucu verir. */
export const fold = (s: string) =>
  s.toLocaleLowerCase("tr").replace(/[ığüşöç]/g, (c) => MAP[c]).normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export const slugify = (s: string) => fold(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

/** İki kelime arasındaki harf farkı (Levenshtein). */
export function distance(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
