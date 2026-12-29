// E-posta gönderimi kurulu değilken bir hesap için 1 saatlik şifre yenileme bağlantısı üretir.
// Kullanım: npm run sifre -- eposta@ornek.com
import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const mail = process.argv[2], file = path.join(process.env.AIMOVIX_DATA_DIR ?? "data", "aimovix.db");
const stop = (m) => { console.error(m); process.exit(1); };
if (!mail) stop("Kullanım: npm run sifre -- eposta@ornek.com");
if (!existsSync(file)) stop("Veritabanı bulunamadı.");
const d = new DatabaseSync(file);
d.exec("PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON");
const u = d.prepare("SELECT id FROM users WHERE email=?").get(mail);
if (!u) stop("Bu e-posta ile hesap yok.");
const t = randomBytes(32).toString("base64url");
d.prepare("INSERT INTO tokens(token_hash,user_id,kind,created_at,expires_at,link) VALUES(?,?,'reset',?,?,1)").run(createHash("sha256").update(t).digest("hex"), u.id, Date.now(), Date.now() + 36e5);
console.log(`${(process.env.AIMOVIX_URL ?? "http://localhost:3000").replace(/\/+$/, "")}/sifre-yenile?kod=${t}`);
