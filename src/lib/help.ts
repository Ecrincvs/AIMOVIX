import "server-only";
import { helpTr } from "@/i18n/yardim.tr";
import { mailOn } from "./mail";
import { setting } from "./settings";

export const help = () => helpTr({ free: setting("access") === "free", reset: mailOn(), moderation: setting("moderation") === "on", email: setting("contact_email") });
