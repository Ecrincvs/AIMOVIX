import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { messages } from "@/i18n";

/** Gmail için adres ve uygulama şifresi yeter; başka hizmette sunucu da yazılır. AIMOVIX_SMTP_URL hepsinin yerine geçer. */
const { AIMOVIX_SMTP_URL: url, AIMOVIX_MAIL_USER: user, AIMOVIX_MAIL_HOST: host = "smtp.gmail.com" } = process.env;
const pass = process.env.AIMOVIX_MAIL_PASS?.replace(/\s/g, "");
const from = process.env.AIMOVIX_MAIL_FROM || (user?.includes("@") ? `AIMOVIX <${user}>` : "");
/** E-posta kurulu değilse doğrulama istenmez ve şifre kodu gönderilemez. */
export const mailOn = () => !!from && (!!url || (!!user && !!pass));
let transport: Transporter | undefined;

export async function sendMail(to: string, subject: string, text: string, html?: string) {
  if (!mailOn()) return false;
  try {
    transport ??= url ? nodemailer.createTransport(url) : nodemailer.createTransport({ host, port: 465, secure: true, auth: { user, pass }, connectionTimeout: 15000 });
    await transport.sendMail({ from, to, subject, text, html });
    return true;
  } catch (e) {
    console.error("E-posta gönderilemedi:", (e as Error).message);
    return false;
  }
}
/** Tek kullanımlık kod e-postası. Görsel içermez; e-posta uygulamaları stil dosyası okumadığı için stiller satır içidir. */
export function sendCode(to: string, kind: "verify" | "reset", code: string) {
  const m = messages("tr").mail, title = kind === "verify" ? m.verifyTitle : m.resetTitle, text = kind === "verify" ? m.verifyText : m.resetText;
  const font = "font-family:Arial,Helvetica,sans-serif";
  const html = `<!doctype html><html lang="tr"><body style="margin:0;background:#060a13"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#060a13"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;${font};color:#f5f8fc"><tr><td style="font-size:24px;letter-spacing:3px;padding-bottom:32px">AIMOVI<span style="color:#3b80ff">X</span></td></tr>
<tr><td style="font-size:24px;font-weight:bold;padding-bottom:12px">${title}</td></tr><tr><td style="font-size:16px;line-height:24px;color:#b4bfd0;padding-bottom:24px">${text}</td></tr>
<tr><td bgcolor="#151e30" align="center" style="border-radius:6px;padding:22px 12px;font-size:34px;font-weight:bold;letter-spacing:8px">${code}</td></tr>
<tr><td style="font-size:14px;line-height:21px;color:#8b98ad;padding-top:24px">${m.codeLife} ${m.ignore}</td></tr></table></td></tr></table></body></html>`;
  return sendMail(to, `${m.codeSubject[kind]}: ${code}`, `${title}\n\n${text}\n\nKod: ${code}\n\n${m.codeLife} ${m.ignore}`, html);
}
