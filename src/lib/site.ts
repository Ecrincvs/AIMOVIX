/** Yayındaki adres. Boşken site arama motorlarına kapalıdır (yerel ve deneme ortamı). */
export const siteUrl = (process.env.AIMOVIX_URL ?? "http://localhost:3000").replace(/\/+$/, "");
export const isPublic = !!process.env.AIMOVIX_URL;
