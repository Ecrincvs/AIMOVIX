// E-posta ayarlarını dener: .env.local içindeki bilgilerle bir deneme e-postası gönderir.
// Kullanım: npm run eposta -- adres@ornek.com
import nodemailer from "nodemailer";

const e = process.env, to = process.argv[2], pass = e.AIMOVIX_MAIL_PASS?.replace(/\s/g, "");
const stop = (m) => { console.error(m); process.exit(1); };
if (!to) stop("Kullanım: npm run eposta -- adres@ornek.com");
if (!e.AIMOVIX_SMTP_URL && (!e.AIMOVIX_MAIL_USER || !pass)) stop(".env.local içinde AIMOVIX_MAIL_USER ya da AIMOVIX_MAIL_PASS boş.");
const t = e.AIMOVIX_SMTP_URL ? nodemailer.createTransport(e.AIMOVIX_SMTP_URL)
  : nodemailer.createTransport({ host: e.AIMOVIX_MAIL_HOST || "smtp.gmail.com", port: 465, secure: true, auth: { user: e.AIMOVIX_MAIL_USER, pass }, connectionTimeout: 15000 });
try {
  await t.sendMail({ from: e.AIMOVIX_MAIL_FROM || `AIMOVIX <${e.AIMOVIX_MAIL_USER}>`, to, subject: "AIMOVIX e-posta denemesi", text: "E-posta ayarları çalışıyor." });
  console.log("Gönderildi. Gelen kutusuna bakın.");
} catch (x) {
  stop(x.code === "EAUTH" ? "Giriş reddedildi. Adres ya da uygulama şifresi yanlış; normal Gmail şifresi çalışmaz." : `Gönderilemedi: ${x.message}`);
}
