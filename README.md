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

Siteden hesap açın, sonra `npm run yonetici -- eposta@ornek.com` çalıştırın. Panel: `/yonetim`. Veritabanı sürümü yükselirken `data/yedekler` içine otomatik yedek alınır.

## Yayına almadan önce

Ödeme ve üreticiye para aktarma, e-posta doğrulama ve şifre sıfırlama, içerik denetimi, video dönüştürme/CDN ve plan başına ekran sınırı henüz yoktur.
