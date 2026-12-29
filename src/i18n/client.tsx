"use client";
import { createContext, useContext } from "react";
import { DEFAULT_LOCALE, messages, type Locale } from ".";

const Ctx = createContext<Locale>(DEFAULT_LOCALE);
export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <Ctx value={locale}>{children}</Ctx>;
}
export const useMessages = () => messages(useContext(Ctx));
