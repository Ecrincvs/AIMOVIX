// Bir hesaba yönetici yetkisi verir ya da geri alır.
// Kullanım: npm run yonetici -- eposta@ornek.com        Geri almak için sonuna: kaldir
import { existsSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const [mail, op] = process.argv.slice(2);
const file = path.join(process.env.AIMOVIX_DATA_DIR ?? "data", "aimovix.db");
const stop = (m) => { console.error(m); process.exit(1); };
if (!mail) stop("Kullanım: npm run yonetici -- eposta@ornek.com [kaldir]");
if (!existsSync(file)) stop("Veritabanı bulunamadı. Önce siteyi bir kez açın.");
const d = new DatabaseSync(file);
d.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON");
if (!d.prepare("SELECT 1 x FROM sqlite_master WHERE name='user_roles'").get()) stop("Veritabanı eski sürümde. Siteyi yeni sürümle bir kez açıp tekrar deneyin.");
const u = d.prepare("SELECT id,name FROM users WHERE email=?").get(mail);
if (!u) stop("Bu e-posta ile hesap yok. Önce siteden hesap oluşturun.");
const off = op === "kaldir";
d.exec("BEGIN IMMEDIATE");
if (off) d.prepare("DELETE FROM user_roles WHERE user_id=?").run(u.id);
else d.prepare("INSERT INTO user_roles(user_id,role) VALUES(?,'admin') ON CONFLICT DO NOTHING").run(u.id);
d.prepare("INSERT INTO audit_log(user_name,action,target,new) VALUES('sunucu komutu','role',?,?)").run(u.name, off ? "kaldırıldı" : "yönetici");
d.exec("COMMIT");
console.log(off ? `${u.name} artık yönetici değil.` : `${u.name} yönetici yapıldı. Panel: /yonetim`);
