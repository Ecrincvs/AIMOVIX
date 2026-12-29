# AIMOVIX

Yalnızca yapay zekâ ile üretilmiş film, dizi ve mini diziler için yayın platformu.

## Çalıştırma

Gereken: Node.js 24 veya üzeri. Ayrı bir veritabanı kurulmaz.

```sh
npm install
npm run dev      # geliştirme: http://localhost:3000
npm run build && npm start
```

`data/` klasörü ilk açılışta oluşur: `aimovix.db` (SQLite) ve `uploads/` (yüklenen dosyalar). Klasörü silmek göstermelik kataloğa geri döndürür, hesapları ve yüklemeleri de siler.

| Ortam değişkeni | Görevi |
|---|---|
| `AIMOVIX_DATA_DIR` | Veri klasörünün yeri |
| `AIMOVIX_URL` | Yayındaki adres, örn. `https://ornek.com`. Boşken site arama motorlarına kapalıdır |
| `AIMOVIX_MAIL_USER`, `AIMOVIX_MAIL_PASS` | Gmail adresi ve uygulama şifresi; `.env.local` içine yazılır. Boşken doğrulama istenmez, şifre kodu gönderilemez. Deneme: `npm run eposta -- adres@ornek.com` |
| `AIMOVIX_MAIL_HOST`, `AIMOVIX_MAIL_FROM` | Gmail dışında bir hizmet için, örn. `smtp.resend.com` ve `AIMOVIX <bilgi@ornek.com>` |
| `AIMOVIX_TRUST_PROXY=1` | Site güvenilir bir vekil sunucunun arkasındaysa ziyaretçi adresini ondan okur (şüpheli izlenme denetimi) |
| `AIMOVIX_HTTP=1` | `npm start` ile HTTPS olmadan oturum açabilmek için (yalnızca yerel deneme) |

## Yapı

- `src/app`: sayfalar. `api/yukle` dosya yükleme, `api/izleme` izleme oturumu, `api/ilerleme` süre ve izlenme sayımı, `medya/[file]` yüklenen dosyalar.
- `src/lib`: veritabanı, oturum, sorgular, sunucu işlemleri. Göstermelik katalog `seed.ts` içindedir.
- `src/i18n`: tüm arayüz metinleri `tr.ts` dosyasında. İngilizce için `en.ts` tamamlanıp `index.ts` içindeki `LOCALES` listesine eklenir.
- `src/app/globals.css`: renk, yazı ve boşluk değişkenleri dosyanın başındadır.
- `scripts/art.py`, `scripts/clips.sh`: göstermelik afişleri ve örnek klipleri üretir.

## Erişim kuralları

Şu an bütün içerik ücretsizdir. Yönetim panelindeki “İzleme erişimi” ayarı “Plan gerekli” yapılırsa yalnızca fragmanlar ve ilk bölümler açık kalır (`gate`, `src/lib/queries.ts`).

## Yönetim

Siteden hesap açın, sonra `npm run yonetici -- eposta@ornek.com` çalıştırın. Panel: `/yonetim`. E-posta kurulana kadar şifre bağlantısı: `npm run sifre -- eposta@ornek.com`. Veritabanı sürümü yükselirken `data/yedekler` içine otomatik yedek alınır.

## Yayına almadan önce

Ödeme ve üreticiye para aktarma, CDN ve plan başına ekran sınırı henüz yoktur.

## Profiller

Her hesapta en çok 5 profil vardır; ilk profil ana profildir. Liste, beğeni ve geçmiş profile, takip hesaba bağlıdır. Çocuk profili yalnızca `Genel` ve `7+` yapımları görür; bu sınır sorgularda uygulanır (`src/lib/queries.ts`, `kids`).

Yardım sayfasının metni `src/i18n/yardim.tr.ts` içindedir.

## Arka plan işleri

`src/lib/housekeeping.ts`: günlük veritabanı yedeği (`data/yedekler`, 7 gün; videolar dahil değil), kullanılmayan yeni yüklemelerin silinmesi, 720p ve 480p kopyalar (sunucuda `ffmpeg` gerekir), görseli olmayan bölümlere videodan alınan kare ve yeni yapım e-postaları.

Yasal metin taslakları `src/i18n/yasal.tr.ts` içindedir; yayından önce avukat kontrolü gerekir.
