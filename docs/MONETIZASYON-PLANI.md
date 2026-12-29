# AIMOVIX üretici kazanç sistemi: analiz ve mimari plan

Durum (29 Aralık 2026): **0–3. adımlar uygulandı**; gelir, bakiye ve ödeme adımları (4–8) başlamadı ve ayrıca onay ister. Aşağıdaki "bugünkü durum" anlatımı uygulamadan öncesine aittir.
Uygulamada iki sadeleştirme var: günlük özet tablosu yerine istatistikler doğrudan izleme oturumlarından hesaplanıyor; program için tek tablo (`creator_program`) kullanılıyor.
Oranlar, eşikler ve alt sınırlar bilerek boş bırakıldı. Belgede harfle gösterilirler ve yönetim panelinden girilirler.

## Kısa sonuç

1. Üreticiye ödeme, yalnızca hesaba geçmiş ve mutabakatı yapılmış gelirden çıkar. Gelir yoksa dağıtılacak tutar da sıfırdır.
2. İzlenme başına sabit ödeme hiçbir yerde olmaz. Bugün stüdyoda görünen "izlenme başına ₺0,15" hesabı kaldırılmalıdır.
3. İlk aşamada para dağıtılmaz ama izleme süresi güvenilir biçimde ölçülmeye başlanır. Sonradan geriye dönük ölçülemeyecek tek şey budur.
4. Mevcut yapı (Next.js, TypeScript, SQLite) korunur. Yeni tablolar eklenir, var olan sayfalar çalışmaya devam eder.

---

## 1. İş modeli analizi

### Gelir oluşmadan ödeme yapmak neden riskli

- **Gider izlenmeyle, gelir üyeyle artar.** Sabit ücretli abonelikte çok izleyen bir üye, izlenme başına ödeme varsa ödediğinden fazlasına mal olabilir. Bugünkü örnek ayarla 30 liralık bir üyelik 200 izlenmede tamamen tükenir; vergi, komisyon ve sunucu buna dahil değildir.
- **Ücretsiz izleyicinin geliri yoktur.** Reklam satılmadan sayılan her izlenme, karşılığı olmayan bir borç üretir.
- **Sabit ücret bot çeker.** İzlenmenin fiyatı belliyse sahte izlenme üretmek hesaplanabilir bir kazanca dönüşür. Paylaşılan gelir modelinde botlar toplam ödemeyi büyütemez.
- **Söz geri alınamaz.** Üreticiye açıklanan bir tutar beklenti, bazı durumlarda da hukuki yükümlülük doğurur.

### Aşamalar

| | Aşama 1: Büyüme | Aşama 2: Kontrollü | Aşama 3: Gelişmiş |
|---|---|---|---|
| Üretici ne yapar | Ücretsiz yükler, takipçi toplar | Davetle ya da başvuruyla programa girer | Ücretli içerik de satar |
| Platform geliri | Yok ya da çok az | Abonelik, sonra reklam | Abonelik, reklam, satış |
| Üretici ne görür | İzlenme, izleme süresi, takipçi | Ek olarak kesinleşen kazanç | Ayrıntılı gelir raporu |
| Ödeme | Yok | Kesinleşmiş gelirden, elle onaylı | Kesinleşmiş gelirden, otomatik |
| Kimlik ve banka | İstenmez | Yalnızca ödeme alacak kişiden | Aynı |

Aşama geçişi takvime bağlı değildir. Aşama 2'yi açmak için şunların hepsi gerekir:

- Gerçek ödeme alınıyor ve en az bir dönem hatasız mutabakat yapılmış.
- O dönemin değişken giderleri biliniyor, paylaşım sonrası platforma kalan tutar bunları karşılıyor.
- Paylaşım oranları ve başvuru ölçütleri panelden girilmiş.
- Üretici sözleşmesi ve vergi yöntemi bir uzman tarafından onaylanmış.
- Sahte izlenme incelemesi en az bir dönem gerçek veriyle denenmiş.

Sistem bu maddeleri panelde liste olarak gösterir ve eksik varken aşamayı açtırmaz.

---

## 2. Hesaplama mantığı

### Ortak kural

```
Net gelir      = tahsil edilen tutar - tahsil edilen vergi - ödeme/mağaza komisyonu - iade - itiraz
Dağıtılabilir  = net gelir - o gelire ait değişken giderler (video depolama, CDN)
Üretici payı   = dağıtılabilir x pay oranı
Platform payı  = dağıtılabilir - üretici payı
Platform sonucu = platform payı + dağıtılmayan gelirler - sabit giderler (personel, yazılım, pazarlama, vergi)
```

- Platform payı **kâr olarak gösterilmez.** Panelde "platform payı" ve "giderler sonrası sonuç" ayrı satırlardır.
- Değişken giderin paylaşım öncesi düşülüp düşülmeyeceği bir iş kararıdır ve üretici sözleşmesinde açık yazılmalıdır.
- Dağıtılabilir tutar sıfırın altındaysa sıfır sayılır; eksi tutar üreticiye borç yazılmaz.

### A. Reklam

- Gelir, içerikle eşleşiyorsa (film öncesi, arası, üzeri) o yapıma yazılır. Üretici payı yalnızca bundan hesaplanır.
- Ana sayfa bannerı ve genel sponsorluk ayrı bir gelir türüdür, üreticiye **otomatik dağıtılmaz.**
- Reklam ağının anlık rakamı "tahmini" sayılır. Kazanç, ağın kesinleşen aylık raporu ve gelen ödeme eşleşince doğar.

### B. Abonelik

İki dağıtım yöntemi var:

| | Ortak havuz | Üye bazlı (öneri) |
|---|---|---|
| Nasıl | Tüm gelir toplanır, toplam izleme süresine göre bölünür | Her üyenin payı yalnızca o üyenin izlediği üreticilere bölünür |
| Bot etkisi | Sahte süre, diğer herkesin payını küçültür | Bir hesap en fazla kendi ödediği paranın payını yönlendirebilir |
| Küçük üretici | Çok izleten az kişi havuzu yutar | Sadık küçük kitle doğrudan karşılık bulur |
| Zorluk | Kolay | Biraz daha fazla hesap |

Üye bazlı formül:

```
Üyenin havuzu(u)  = u üyesinin dönemdeki dağıtılabilir geliri x abonelik pay oranı
Puan(u, yapım)    = geçerli izleme süresi x performans katsayısı
Kazanç(u, yapım)  = üyenin havuzu x puan(u, yapım) / u'nun toplam puanı
```

- Performans katsayısı (örneğin tamamlama oranı) panelden açılır; başlangıçta etkisizdir. Yalnızca dağılımı değiştirir, toplam ödemeyi büyütemez.
- Hiçbir şey izlememiş üyenin payı ile programa katılmamış üreticilerin payı için kural seçilmelidir (platformda kalır ya da yedek fona gider).
- Yıllık abonelik geliri aylara bölünür; peşin gelen para ilk ayda dağıtılmaz.

### C. Ücretli içerik

```
Üretici kazancı = (satış - vergi - komisyon - iade) x satış pay oranı
```

Kazanç, iade süresi dolana kadar bekler. Sonradan gelen iade ya da itiraz eksi kayıt olarak işlenir.

### Kazancın yaşam döngüsü

`tahmini → kesinleşti → bekletiliyor (varsa inceleme) → ödenebilir → ödendi`

Üreticiye toplam bakiyede yalnızca kesinleşen tutar gösterilir. Tahmini tutar gösterilecekse ayrı durur ve "değişebilir" yazar.

### Zararı önleyen değişmez kurallar

Bunlar panel ayarı değil, kodun izin vermeyeceği durumlardır:

1. Dönem, tahsilat ile sağlayıcı raporu eşleşmeden kapanmaz.
2. Bir gelir türünde dağıtılan toplam, o türün üretici havuzunu aşamaz.
3. Oran girilmemişse o gelir türü dağıtılamaz. Varsayılan oran yoktur.
4. Üretici ve platform payı toplamı her zaman %100'dür.
5. Oran değişikliği yalnızca gelecek döneme uygulanır; kapanmış dönem değişmez.
6. Tutarlar kuruş gibi en küçük birimde tam sayı tutulur. Yuvarlama artığı kuralla dağıtılır, toplam birebir tutar.
7. Kapanmış kayıt silinmez ve düzenlenmez; hata ters kayıtla düzeltilir.
8. Ödeme emri, ödenebilir bakiyeden ve ayrılmış nakitten fazla olamaz. Aynı emir iki kez gönderilemez.

---

## 3. Mevcut kodun durumu ve veritabanı

### Bugünkü durum

| Bulgu | Neden önemli | Yer |
|---|---|---|
| Stüdyo her izlenmeyi 0,15 ile çarpıp "Tahmini kazanç" gösteriyor | Karşılığı olmayan bir gelir sözü | `src/lib/queries.ts`, `src/app/studyo/page.tsx` |
| Tek bir istek izlenme saydırıyor; konumu tarayıcı bildiriyor | Hiç izlemeden izlenme üretilebilir | `src/app/api/ilerleme/route.ts` |
| Üye olmayanın kimliği, istekle gelen IP ve tarayıcı bilgisinden üretiliyor | Önünde güvenilir bir vekil sunucu yoksa taklit edilebilir | aynı dosya |
| İzleme **süresi** kaydedilmiyor, yalnızca izlenme sayısı ve son konum var | Gelir süreye göre dağıtılamaz | `views`, `progress` tabloları |
| Plan ödeme yapılmadan seçiliyor | "Premium" görünen üye gelir getirmiyor; gelir sayılmamalı | `src/lib/actions.ts`, `choosePlan` |
| Yönetici rolü yok | Panel için yetki altyapısı gerekiyor | `users` tablosu |
| Yapım ya da hesap silinince bağlı kayıtlar da siliniyor | Mali geçmiş kaybolur | `src/lib/db.ts` |
| Şema sürümü takibi yok | Dolu veritabanına yeni tablo eklemek güvenli değil | `src/lib/db.ts` |

### Yeni tablolar

Mevcut tablolar kalır. Tutar alanları tam sayıdır ve her tutarın yanında para birimi bulunur.

**Yetki ve ayarlar**
- `user_roles`: kullanıcı, rol (yönetici, finans, içerik denetimi).
- `settings`: anahtar, değer, geçerlilik başlangıcı, değiştiren. Eski değerler saklanır.
- `revenue_share_rules`: gelir türü, üretici payı, kapsam (genel ya da tek üretici), geçerlilik başlangıcı, onaylayan.
- `audit_log`: kim, ne zaman, neyi, hangi değerden hangi değere çevirdi, gerekçe. Yalnızca eklenir.

**Üretici programı**
- `monetization_applications`: üretici, durum, başvurudaki ölçümler, karar, gerekçe, kararı veren.
- `creator_monetization`: üretici, durum (kapalı, davetli, etkin, askıda), açık gelir türleri, kabul ettiği sözleşme sürümü.
- `payout_accounts`: sağlayıcı, sağlayıcıdaki hesap kimliği, ülke, para birimi, doğrulama durumu. **Kimlik belgesi ve IBAN burada tutulmaz.**

**İzleme ölçümü**
- `watch_sessions`: oturum kimliği, izleyici, yapım, bölüm, başlangıç, geçerli saniye, durum, risk puanı.
- `watch_daily`: gün, yapım, izleyici, geçerli saniye. Hesaplama bu özetten yapılır.
- `fraud_flags`: oturum/izleyici/yapım, kural, kanıt, karar, inceleyen.

**Gelir**
- `subscriptions` ve `payments`: sağlayıcı kimliği, tutar, vergi, komisyon, iade, dönem, durum.
- `ad_revenue`: dönem, yerleşim, yapım (yoksa platform geliri), tahmini ve kesinleşen tutar.
- `purchases`: ücretli içerik satışları ve iadeleri (Aşama 3).
- `platform_costs`: dönem, tür (CDN, depolama, komisyon, vergi, diğer), değişken ya da sabit, tutar.
- `provider_events`: sağlayıcı bildirimlerinin kimliği; aynı bildirim iki kez işlenmez.

**Dağıtım ve ödeme**
- `accounting_periods`: dönem, durum (açık, mutabakatta, kapalı), kapatan.
- `earnings`: dönem, üretici, yapım, gelir türü, tutar, kullanılan kural, durum.
- `ledger_entries`: çift taraflı mali defter. Her işlemin toplamı sıfırdır ve kayıt değiştirilemez.
- `payouts`, `payout_items`: ödeme emirleri, içerdiği kazançlar, sağlayıcı sonucu.
- `exchange_rates`: tarih, para birimleri, kur, kaynak.

### Var olan yapıya dokunacak değişiklikler

- Şema sürüm takibi ve her yükseltmeden önce otomatik veritabanı yedeği.
- Mali kaydı olan üretici ve yapım için kalıcı silme yerine arşivleme.
- `views` tablosu genel izlenme sayacı olarak kalır, para hesabında **kullanılmaz.**

SQLite ilk iki aşama için tek sunucuda yeterlidir. Birden çok sunucu gerekirse veritabanı kararı o zaman ayrıca ele alınır.

---

## 4. Yönetim paneli (`/yonetim`)

| Bölüm | İçerik |
|---|---|
| Durum | Aşama, açık gelir türleri, aşama geçiş listesi, dikkat isteyen işler |
| Üreticiler | Programı açma, kapatma, davet, askıya alma; üretici bazında kazanç raporu |
| Başvurular | Ölçümlerle birlikte onaylama ya da gerekçeli ret |
| Gelir ve gider | Tür bazında brüt, kesinti, net, üretici payı, platform payı, giderler sonrası sonuç |
| Oranlar ve kurallar | Pay oranları, başvuru ölçütleri, en düşük ödeme tutarı, bekletme süresi; geçerlilik tarihi ve geçmişiyle |
| Dönemler | Mutabakat, dağıtım önizlemesi, kapatma |
| Ödemeler | Bekleyen, onaylanan, gönderilen, başarısız; geçmiş ve dışa aktarma |
| Şüpheli izlenme | Uyarılar, kanıt, geçerli say / geçersiz say, itirazlar |
| İşlem kaydı | Paneldeki tüm mali değişiklikler |

- Oran değişikliği kaydedilmeden önce son kapanan dönem üzerinde etkisini gösterir.
- Ödeme onayı ve oran değişikliği yeniden şifre ister. İkinci kişi onayı, ekip büyüyünce açılabilecek bir ayardır.
- İlk yönetici hesabı siteden değil, sunucudaki bir komutla atanır.

---

## 5. Üretici paneli

**Aşama 1'de (herkese)**
- İzlenme, geçerli izleme süresi, ortalama izleme, tamamlama oranı, beğeni, yeni takipçi.
- Yapım ve bölüm kırılımı, izleyicinin bıraktığı nokta, ülke dağılımı (küçük sayılar gizlenir).
- Kazanç alanında tutar yerine tek açıklama: "Para kazanma programı henüz açık değil. Açıldığında buradan başvurabilirsiniz."

**Aşama 2'den sonra (programdaki üreticilere)**
- Başvuru durumu ve ölçütlere göre konumu.
- Kesinleşen, bekletilen, ödenebilir ve ödenen tutarlar; gelir türü ve yapım kırılımı.
- Her tutarın hesabı: net gelir, uygulanan oran, dönem.
- Geçersiz sayılan izlenmelerin toplamı ve itiraz yolu.
- Ödeme geçmişi, belge indirme, ödeme hesabı doğrulama durumu.

---

## 6. Sahte izlenme ve gelir manipülasyonu

**Ölçüm**
1. Oynatma başlayınca sunucu imzalı, kısa ömürlü bir oturum verir. Oturumsuz bildirim sayılmaz.
2. Oynatıcı düzenli aralıkla bildirim gönderir. Sunucu, geçen gerçek süreden fazlasını kabul etmez; ileri sarılan bölüm süreye eklenmez.
3. Aynı üyenin eş zamanlı oturumları toplanmaz. Aynı yapımı tekrar izlemenin sayılacağı üst sınır panelden belirlenir.
4. Üreticinin kendi izlemesi sayılmaz. Aynı ödeme hesabı ya da cihazla ilişkili hesaplar incelemeye düşer.
5. Üye olmayan izlenmeler istatistikte görünür, **abonelik gelirine hiç girmez.**

**İnceleme işaretleri:** kısa sürede çok yeni hesap, tek kaynaktan yoğun izleme, saat boyunca kesintisiz izleme, neredeyse aynı davranan oturumlar, yalnızca tek üreticiyi izleyen hesap kümeleri, iade edilen aboneliklerden gelen izleme.

**Karar süreci**
- İşaretlenen izleme dağıtımdan önce bekletilir. Tek bir otomatik işaret kalıcı ceza doğurmaz; kararı kişi verir, üreticiye itiraz hakkı tanınır.
- Geçersiz sayılan pay, aynı dönemde kuralına göre yeniden dağıtılır ya da platformda kalır.
- Ödenmiş dönemde sonradan bulunan hile, sonraki kazançtan ters kayıtla düşülür.
- Kesin kurallar üreticilere genel hatlarıyla anlatılır, eşikler açıklanmaz.

Hiçbir yöntem sahte izlenmeyi tamamen bitirmez. Üye bazlı dağıtım, bekletme süresi ve kapanış incelemesi birlikte zararı sınırlar: hileli bir üyelik en fazla kendi ödediği paranın üretici payını geri alabilir.

---

## 7. Farklı ülkelerde ödeme

- **Sağlayıcı katmanı:** Uygulama tek bir arayüzle konuşur (`hesap aç`, `doğrulama durumu`, `ödeme gönder`, `sonucu al`). Ülkeye göre farklı sağlayıcı bağlanabilir.
- **Kimlik doğrulama:** Belgeler doğrudan sağlayıcının ekranında alınır. AIMOVIX yalnızca sonuç ve hesap kimliğini tutar.
- **Para birimi:** Gelir kazanıldığı birimde, kazanç üreticinin biriminde izlenir. Dönem kapanışındaki kur kayda yazılır; kur farkını ve çevrim masrafını kimin taşıyacağı sözleşmede belirtilir.
- **Ülke ayarları:** Desteklenen ülke, para birimi, en düşük ödeme, vergi kesintisi ve gerekli belge ülke bazında tutulur. Desteklenmeyen ülkedeki üretici içerik yayınlayabilir ama ödeme programına alınmaz.
- **Dönem saati:** Kayıtlar UTC tutulur, dönem kapanışı tek ve ilan edilmiş bir saat dilimine göre yapılır.

Sağlayıcı seçimi şirketin kurulu olacağı ülkeye bağlıdır; bu netleşmeden isim önermek doğru olmaz.

**Uzmana sorulması gerekenler:** üretici adına para tutmanın ödeme hizmetleri mevzuatındaki yeri, üreticiye ödemede stopaj ve fatura, yurt dışı ödeme vergisi, KVKK ve GDPR, internetten isteğe bağlı yayın için RTÜK lisansı, yapay zekâ ile üretilen içerikte telif ve kişilik hakları.

---

## 8. Uygulama sırası

Her adım ayrı onaylanır ve tek başına çalışır durumda bırakılır.

| Adım | Ne yapılır | Para hareketi |
|---|---|---|
| 0 | İzlenme başına ₺0,15 hesabını ve "Tahmini kazanç" alanlarını kaldırma | Yok |
| 1 | Şema sürümü, yedek, yönetici rolü, işlem kaydı, silme yerine arşivleme | Yok |
| 2 | Güvenilir izleme süresi ölçümü ve üretici istatistikleri | Yok |
| 3 | Yönetim paneli: ayarlar, program durumu, başvurular, şüpheli izlenme | Yok |
| 4 | Gelir, gider, dönem ve defter kayıtları; deneme verisiyle dağıtım önizlemesi | Yok |
| 5 | Gerçek abonelik tahsilatı | Yalnızca giriş |
| 6 | Reklam geliri kaydı ve içerikle eşleştirme | Yalnızca giriş |
| 7 | Davetli üreticilerle elle onaylı ödeme | Giriş ve çıkış |
| 8 | Ücretli içerik ve otomatik ödeme | Giriş ve çıkış |

0–3 arası Aşama 1 için yeterlidir ve hiçbir ticari oran gerektirmez.

## 9. Sizden gereken kararlar

**Adım 0–3 için**
1. Aşama 1'de filmler ve tüm bölümler ücretsiz mi olsun? Bugün film ve ikinci bölümden sonrası plan istiyor. Öneri: ücretsiz olsun; üreticinin kitle kurabilmesi buna bağlı.
2. Ücretli planlar ödeme bağlanana kadar gizlensin mi? Öneri: gizlensin. Reklam yokken "reklamsız izleme" satılamaz.
3. Program başlangıçta tamamen kapalı mı, davetle mi olsun? Öneri: kapalı, ama üretici ilgisini belirtebilsin.

**Adım 4 ve sonrası için (şimdi gerekmez)**
4. Abonelik dağıtımı: üye bazlı mı, ortak havuz mu?
5. Pay oranları, başvuru ölçütleri, en düşük ödeme tutarı, bekletme süresi.
6. Değişken giderler paylaşımdan önce mi düşülecek?
7. İzlenmemiş üyelik ve program dışı üretici payı nereye gidecek?
8. Şirket hangi ülkede kurulu olacak?
