import type { Messages } from "./tr";

type Deep<T> = { [K in keyof T]?: T[K] extends (...a: never[]) => unknown ? T[K] : T[K] extends object ? Deep<T[K]> : T[K] };

/**
 * İngilizce çeviri. Eksik anahtarlar Türkçeye düşer.
 * Tamamlandığında `index.ts` içindeki LOCALES listesine "en" eklemek yeterlidir.
 */
export const en: Deep<Messages> = {
  nav: { home: "Home", series: "Series", films: "Films", minis: "Mini Series", creators: "Creators", login: "Sign In", search: "Search" },
  kind: { series: "Series", film: "Film", mini: "Mini series" },
};
