import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { seed } from "./seed";

export const DATA_DIR = process.env.AIMOVIX_DATA_DIR ?? path.join(/*turbopackIgnore: true*/ process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

/** Sıra değişmez; yeni sürüm her zaman sona eklenir. */
const MIGRATIONS = [`
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL, plan TEXT NOT NULL DEFAULT 'free', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS sessions(
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS creators(
  id INTEGER PRIMARY KEY, user_id INTEGER UNIQUE REFERENCES users(id) ON DELETE CASCADE, handle TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL, country TEXT NOT NULL DEFAULT '', bio TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS titles(
  id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, creator_id INTEGER NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('series','film','mini')), title TEXT NOT NULL, tagline TEXT NOT NULL DEFAULT '',
  synopsis TEXT NOT NULL DEFAULT '', genre TEXT NOT NULL, year INTEGER NOT NULL, country TEXT NOT NULL DEFAULT '',
  maturity TEXT NOT NULL DEFAULT 'Genel', duration_min INTEGER NOT NULL DEFAULT 0,
  cover TEXT, backdrop TEXT, trailer TEXT, video TEXT, lettering TEXT NOT NULL DEFAULT 'sans',
  -- sahne görselinin yatay odağı (%): geniş alanlar ve dar alanlar için
  focus_wide INTEGER NOT NULL DEFAULT 78, focus_tight INTEGER NOT NULL DEFAULT 72,
  featured INTEGER NOT NULL DEFAULT 0, demo_rank INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft', publish_at TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')),
  search TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS episodes(
  id INTEGER PRIMARY KEY, title_id INTEGER NOT NULL REFERENCES titles(id) ON DELETE CASCADE, season INTEGER NOT NULL DEFAULT 1,
  number INTEGER NOT NULL, title TEXT NOT NULL, synopsis TEXT NOT NULL DEFAULT '', duration_min INTEGER NOT NULL DEFAULT 0,
  video TEXT, UNIQUE(title_id, season, number));
CREATE TABLE IF NOT EXISTS watchlist(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title_id INTEGER NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(user_id, title_id));
CREATE TABLE IF NOT EXISTS likes(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title_id INTEGER NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(user_id, title_id));
CREATE TABLE IF NOT EXISTS follows(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, creator_id INTEGER NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(user_id, creator_id));
CREATE TABLE IF NOT EXISTS progress(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title_id INTEGER NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  episode_id INTEGER REFERENCES episodes(id) ON DELETE CASCADE, position REAL NOT NULL, duration REAL NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(user_id, title_id));
CREATE TABLE IF NOT EXISTS views(
  id INTEGER PRIMARY KEY, title_id INTEGER NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  episode_id INTEGER NOT NULL DEFAULT 0, viewer TEXT NOT NULL, day TEXT NOT NULL DEFAULT (date('now')),
  UNIQUE(title_id, episode_id, viewer, day));
CREATE INDEX IF NOT EXISTS views_title ON views(title_id, day);
CREATE TABLE IF NOT EXISTS uploads(
  file TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, media TEXT NOT NULL,
  mime TEXT NOT NULL, size INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
`, `
ALTER TABLE titles ADD COLUMN archived_at TEXT;
ALTER TABLE episodes ADD COLUMN created_at TEXT;
CREATE TABLE user_roles(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, role TEXT NOT NULL CHECK(role='admin'));
CREATE TABLE settings(id INTEGER PRIMARY KEY, key TEXT NOT NULL, value TEXT NOT NULL, changed_by INTEGER, changed_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX settings_key ON settings(key,id);
CREATE TABLE audit_log(id INTEGER PRIMARY KEY, at TEXT NOT NULL DEFAULT (datetime('now')), user_id INTEGER, user_name TEXT NOT NULL,
  action TEXT NOT NULL, target TEXT NOT NULL, old TEXT NOT NULL DEFAULT '', new TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '');
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_log BEGIN SELECT RAISE(ABORT,'islem kaydi degistirilemez'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_log BEGIN SELECT RAISE(ABORT,'islem kaydi silinemez'); END;
CREATE TABLE creator_program(creator_id INTEGER PRIMARY KEY REFERENCES creators(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK(status IN ('interested','approved','rejected','suspended')), note TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE watch_sessions(
  id TEXT PRIMARY KEY, title_id INTEGER NOT NULL REFERENCES titles(id) ON DELETE RESTRICT, episode_id INTEGER NOT NULL DEFAULT 0,
  viewer TEXT NOT NULL, user_id INTEGER, ip_hash TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'dogrudan',
  day TEXT NOT NULL DEFAULT (date('now')), started_at INTEGER NOT NULL, last_at INTEGER NOT NULL, seconds REAL NOT NULL DEFAULT 0,
  max_position REAL NOT NULL DEFAULT 0, duration REAL NOT NULL DEFAULT 0, mismatches INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ok' CHECK(status IN ('ok','own','review','invalid')));
CREATE INDEX watch_title ON watch_sessions(title_id,day);
CREATE INDEX watch_viewer ON watch_sessions(viewer,day);
CREATE INDEX watch_day ON watch_sessions(day);
CREATE TABLE viewer_clock(viewer TEXT PRIMARY KEY, until INTEGER NOT NULL);
CREATE TABLE daily_salt(day TEXT PRIMARY KEY, salt TEXT NOT NULL);
CREATE TABLE fraud_flags(id INTEGER PRIMARY KEY, rule TEXT NOT NULL, day TEXT NOT NULL, subject TEXT NOT NULL, title_id INTEGER NOT NULL DEFAULT 0,
  evidence REAL NOT NULL, status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','valid','invalid')), created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(rule,day,subject,title_id));
CREATE TABLE flag_sessions(flag_id INTEGER NOT NULL REFERENCES fraud_flags(id) ON DELETE CASCADE, session_id TEXT NOT NULL REFERENCES watch_sessions(id) ON DELETE CASCADE, PRIMARY KEY(flag_id,session_id));
`, `
ALTER TABLE users ADD COLUMN email_verified_at TEXT;
ALTER TABLE users ADD COLUMN mail_news INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN unsub TEXT;
ALTER TABLE users ADD COLUMN terms_at TEXT;
ALTER TABLE titles ADD COLUMN subtitle TEXT;
ALTER TABLE titles ADD COLUMN review TEXT NOT NULL DEFAULT 'ok' CHECK(review IN ('ok','pending','blocked'));
ALTER TABLE titles ADD COLUMN review_note TEXT NOT NULL DEFAULT '';
ALTER TABLE episodes ADD COLUMN subtitle TEXT;
ALTER TABLE episodes ADD COLUMN review TEXT NOT NULL DEFAULT 'ok' CHECK(review IN ('ok','pending','blocked'));
ALTER TABLE uploads ADD COLUMN height INTEGER;
-- bu sürümden önce yüklenen dosyalar kendiliğinden temizlenmez
ALTER TABLE uploads ADD COLUMN keep INTEGER NOT NULL DEFAULT 0;
UPDATE uploads SET keep=1;
CREATE TABLE renditions(source TEXT NOT NULL REFERENCES uploads(file) ON DELETE CASCADE, height INTEGER NOT NULL, file TEXT NOT NULL UNIQUE, size INTEGER NOT NULL, PRIMARY KEY(source,height));
CREATE TABLE tokens(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK(kind IN ('reset','verify')), created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE reports(id INTEGER PRIMARY KEY, title_id INTEGER NOT NULL REFERENCES titles(id) ON DELETE CASCADE, viewer TEXT NOT NULL, reason TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')), created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX reports_open ON reports(status,title_id);
CREATE TABLE seen(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, PRIMARY KEY(user_id,key));
CREATE TABLE mailed(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, PRIMARY KEY(user_id,key));
`, `
ALTER TABLE tokens ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;
ALTER TABLE tokens ADD COLUMN link INTEGER NOT NULL DEFAULT 0;
UPDATE tokens SET link=1;
`, `
CREATE TABLE profiles(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL,
  color INTEGER NOT NULL DEFAULT 0, kids INTEGER NOT NULL DEFAULT 0, pin_hash TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX profiles_user ON profiles(user_id,id);
-- her hesabın ilk profili ana profildir; silinemez ve çocuk profili yapılamaz
INSERT INTO profiles(user_id,name) SELECT id,name FROM users ORDER BY id;
CREATE TRIGGER user_profile AFTER INSERT ON users BEGIN INSERT INTO profiles(user_id,name) VALUES(NEW.id,NEW.name); END;
ALTER TABLE sessions ADD COLUMN profile_id INTEGER REFERENCES profiles(id) ON DELETE SET NULL;
CREATE TABLE watchlist2(profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, title_id INTEGER NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(profile_id,title_id));
INSERT INTO watchlist2 SELECT p.id,w.title_id,w.created_at FROM watchlist w JOIN profiles p ON p.user_id=w.user_id;
DROP TABLE watchlist; ALTER TABLE watchlist2 RENAME TO watchlist;
CREATE TABLE likes2(profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, title_id INTEGER NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(profile_id,title_id));
INSERT INTO likes2 SELECT p.id,w.title_id,w.created_at FROM likes w JOIN profiles p ON p.user_id=w.user_id;
DROP TABLE likes; ALTER TABLE likes2 RENAME TO likes;
CREATE TABLE progress2(profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, title_id INTEGER NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  episode_id INTEGER REFERENCES episodes(id) ON DELETE CASCADE, position REAL NOT NULL, duration REAL NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(profile_id,title_id));
INSERT INTO progress2 SELECT p.id,w.title_id,w.episode_id,w.position,w.duration,w.updated_at FROM progress w JOIN profiles p ON p.user_id=w.user_id;
DROP TABLE progress; ALTER TABLE progress2 RENAME TO progress;
CREATE TABLE episode_progress(profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE, episode_id INTEGER NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
  position REAL NOT NULL, duration REAL NOT NULL, PRIMARY KEY(profile_id,episode_id));
INSERT INTO episode_progress SELECT profile_id,episode_id,position,duration FROM progress WHERE episode_id IS NOT NULL;
ALTER TABLE episodes ADD COLUMN still TEXT;
ALTER TABLE episodes ADD COLUMN still_auto INTEGER NOT NULL DEFAULT 0;
ALTER TABLE episodes ADD COLUMN intro_start REAL;
ALTER TABLE episodes ADD COLUMN intro_end REAL;
ALTER TABLE uploads ADD COLUMN framed INTEGER NOT NULL DEFAULT 0;
`];

const store = globalThis as unknown as { __aimovixDb?: DatabaseSync };

/** Bağlantı ilk istekte açılır; tablo ve göstermelik katalog yoksa oluşturulur. */
export function db(): DatabaseSync {
  if (store.__aimovixDb) return store.__aimovixDb;
  mkdirSync(UPLOAD_DIR, { recursive: true });
  const d = new DatabaseSync(path.join(DATA_DIR, "aimovix.db"));
  d.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");
  const version = () => (d.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
  const used = d.prepare("SELECT 1 x FROM sqlite_master WHERE name='users'").get();
  if (used && version() < MIGRATIONS.length) {
    // Dolu veritabanı yükseltilmeden önce yedeği alınır.
    const dir = path.join(DATA_DIR, "yedekler");
    mkdirSync(dir, { recursive: true });
    d.prepare("VACUUM INTO ?").run(path.join(dir, `aimovix-s${version()}-${Date.now()}.db`));
  }
  d.exec("BEGIN IMMEDIATE");
  try {
    for (let v = version(); v < MIGRATIONS.length; v++) d.exec(`${MIGRATIONS[v]}; PRAGMA user_version=${v + 1}`);
    const { n } = d.prepare("SELECT count(*) n FROM titles").get() as { n: number };
    if (n === 0) seed(d);
    d.exec("COMMIT");
  } catch (e) {
    d.exec("ROLLBACK");
    d.close();
    throw e;
  }
  return (store.__aimovixDb = d);
}
export const all = <T>(sql: string, ...p: (string | number | null)[]) => db().prepare(sql).all(...p).map((r) => ({ ...r })) as T[];
export const get = <T>(sql: string, ...p: (string | number | null)[]) => {
  const r = db().prepare(sql).get(...p);
  return r ? ({ ...r } as T) : undefined;
};
export const run = (sql: string, ...p: (string | number | null)[]) => db().prepare(sql).run(...p);

/** Birden çok yazmayı tek işlem yapar; hata olursa hiçbiri kalmaz. */
export function tx<T>(fn: () => T): T {
  const d = db();
  d.exec("BEGIN IMMEDIATE");
  try {
    const r = fn();
    d.exec("COMMIT");
    return r;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}
