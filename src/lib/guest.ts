import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";

const NAME = "aimovix_misafir";
/** Üye olmayan izleyici için rastgele kimlik; kişisel bilgi taşımaz, yalnızca izlenmeyi iki kez saymamak içindir. */
export async function guestId(create: boolean) {
  const jar = await cookies(), old = jar.get(NAME)?.value;
  if (old && /^[a-f0-9]{24}$/.test(old)) return old;
  if (!create) return "";
  const id = randomBytes(12).toString("hex");
  jar.set(NAME, id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 180 * 86400, secure: process.env.NODE_ENV === "production" && process.env.AIMOVIX_HTTP !== "1" });
  return id;
}
