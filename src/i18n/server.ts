import "server-only";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, messages, resolveLocale } from ".";

export const getLocale = async () => resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value);
export const getMessages = async () => messages(await getLocale());
