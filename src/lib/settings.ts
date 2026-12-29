import "server-only";
import { get, run } from "./db";

/** Panelden yönetilen ayarlar. Sayısal olanların sınırı yalnızca yazım hatasını önler. */
export const SETTINGS = {
  access: { default: "free", options: ["free", "plans"] },
  program: { default: "closed", options: ["closed", "invite"] },
  moderation: { default: "on", options: ["on", "off"] },
  legal: { default: "draft", options: ["draft", "ready"] },
  company_name: { default: "", text: 120 },
  company_address: { default: "", text: 200 },
  contact_email: { default: "", text: 120 },
  upload_quota_gb: { default: "20", min: 1, max: 10000 },
  upload_daily: { default: "50", min: 1, max: 5000 },
  view_seconds: { default: "10", min: 1, max: 600 },
  rewatch_limit: { default: "3", min: 1, max: 50 },
  flag_hours: { default: "16", min: 1, max: 24 },
  flag_same_ip: { default: "20", min: 2, max: 10000 },
  flag_new_accounts: { default: "15", min: 2, max: 10000 },
} as const;
export type SettingKey = keyof typeof SETTINGS;

export const setting = (k: SettingKey) =>
  get<{ value: string }>("SELECT value FROM settings WHERE key=? ORDER BY id DESC LIMIT 1", k)?.value ?? SETTINGS[k].default;
export const settingNumber = (k: SettingKey) => Number(setting(k));

export function validSetting(k: string, v: string): k is SettingKey {
  if (!Object.hasOwn(SETTINGS, k)) return false;
  const s = SETTINGS[k as SettingKey];
  if ("options" in s) return (s.options as readonly string[]).includes(v);
  if ("text" in s) return v.length <= s.text && (k !== "contact_email" || v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v));
  const n = Number(v);
  return v !== "" && Number.isInteger(n) && n >= s.min && n <= s.max;
}
/** Eski değer silinmez; her değişiklik yeni satırdır. */
export const writeSetting = (k: SettingKey, v: string, by: number) => run("INSERT INTO settings(key,value,changed_by) VALUES(?,?,?)", k, v, by);
