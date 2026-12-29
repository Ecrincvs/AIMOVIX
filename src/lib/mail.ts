import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

const url = process.env.AIMOVIX_SMTP_URL, from = process.env.AIMOVIX_MAIL_FROM;
/** E-posta sunucusu tanımlı değilse doğrulama istenmez ve şifre bağlantısı gönderilemez. */
export const mailOn = () => !!url && !!from;
let transport: Transporter | undefined;

export async function sendMail(to: string, subject: string, text: string) {
  if (!mailOn()) return false;
  try {
    transport ??= nodemailer.createTransport(url!);
    await transport.sendMail({ from, to, subject, text });
    return true;
  } catch (e) {
    console.error("E-posta gönderilemedi:", (e as Error).message);
    return false;
  }
}
