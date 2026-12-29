import { en } from "./en";
import { tr, type Messages } from "./tr";

/** Kullanıcıya açık diller. */
export const LOCALES = ["tr"] as const;
export type Locale = "tr" | "en";
export const DEFAULT_LOCALE: Locale = "tr";
export const LOCALE_COOKIE = "aimovix_dil";

const merge = (a: object, b: object): object =>
  Object.fromEntries(Object.entries(a).map(([k, v]) => {
    const o = (b as Record<string, unknown>)[k];
    return [k, o === undefined ? v : typeof v === "object" && v ? merge(v, o as object) : o];
  }));
const dict: Record<Locale, Messages> = { tr, en: merge(tr, en) as Messages };
export const messages = (l: Locale) => dict[l];
export const resolveLocale = (v?: string): Locale => ((LOCALES as readonly string[]).includes(v ?? "") ? (v as Locale) : DEFAULT_LOCALE);
export type { ErrorCode, Messages } from "./tr";
