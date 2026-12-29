/** Yardım sayfasının metni. Yalnızca sitede gerçekten çalışan özellikler yazılır. */
export type Help = { title: string; items: [question: string, answer: string][] }[];
export function helpTr(o: { free: boolean; reset: boolean; moderation: boolean; email: string }): Help {
  return [
    { title: "Başlarken", items: [
      ["AIMOVIX nedir?", "Yalnızca yapay zekâ ile üretilmiş film, dizi ve mini dizilerin yayınlandığı bir izleme platformu. İzleyebilir, sevdiğiniz üreticileri takip edebilir ya da kendi yapımınızı yayınlayabilirsiniz."],
      ["İzlemek ücretli mi?", o.free ? "Hayır. Şu an bütün yapımlar ücretsiz ve üye olmadan izlenebilir." : "Fragmanlar ve her dizinin ilk bölümü ücretsizdir. Filmler ve sonraki bölümler için plan gerekir."],
      ["Neden hesap açayım?", "Hesabınız listenizi tutar, kaldığınız yerden devam etmenizi sağlar, izlediklerinize göre öneri verir ve takip ettiğiniz üreticilerin yeni yapımlarını haber verir."],
      ["Hangi cihazlarda izleyebilirim?", "Güncel bir tarayıcısı olan telefon, tablet ve bilgisayarlarda. Televizyon uygulamamız henüz yok; tarayıcınız destekliyorsa oynatıcının ayarlarında “Televizyona Yansıt” seçeneği görünür."],
      ["Siteyi uygulama gibi kullanabilir miyim?", "Evet. Telefonunuzun tarayıcı menüsünden “Ana ekrana ekle”yi seçin. İnternetsiz izleme henüz yok."],
    ] },
    { title: "İzleme", items: [
      ["Görüntü takılıyor, ne yapmalıyım?", "Oynatıcıdaki ayarlar düğmesinden daha düşük bir görüntü kalitesi seçin. “Otomatik” seçiliyse takılmalarda kalite kendiliğinden düşer. Kalite seçeneği her yapımda bulunmayabilir."],
      ["Oynatma hızını nasıl değiştiririm?", "Oynatıcıdaki ayarlar düğmesine basıp hızı seçin. 0,5 ile 2 kat arasında ayarlanır."],
      ["Klavye kısayolları neler?", "Boşluk ya da K oynatır ve duraklatır, sağ ve sol ok 10 saniye atlar, F tam ekran yapar, M sesi kapatır, S jeneriği geçer."],
      ["Altyazı var mı?", "Üretici altyazı eklediyse oynatıcıda altyazı düğmesi görünür."],
    ] },
    { title: "Profiller ve çocuklar", items: [
      ["Ailem aynı hesabı kullanabilir mi?", "Evet. Bir hesapta en çok 5 profil açabilirsiniz. Her profilin listesi, geçmişi ve önerileri ayrıdır."],
      ["Çocuk profili ne yapar?", "Yalnızca “Genel” ve “7+” işaretli yapımları gösterir; hesap ayarları, stüdyo ve takip kapalıdır. Yaş sınırını yapımı yükleyen üretici belirler, bu yüzden küçük çocuklarda seçilen yapımı yine de kontrol edin."],
      ["Çocuğum benim profilime geçebilir mi?", "Profilinize 4 haneli bir PIN koyarsanız geçemez. PIN yoksa geçiş serbesttir."],
      ["PIN'imi unuttum.", "Çıkış yapıp hesap şifrenizle yeniden girin. Ana profilde açılırsınız; “Profilleri Yönet” bölümünden hesap şifrenizle yeni PIN koyabilirsiniz."],
    ] },
    { title: "Hesap", items: [
      ["Şifremi unuttum.", o.reset ? "Giriş sayfasındaki “Şifremi unuttum” bağlantısına basın. E-postanıza 6 haneli bir kod göndeririz." : "E-posta gönderimi henüz açık değil. Şifrenizi yenilemek için bize ulaşın."],
      ["Hesabımı nasıl silerim?", "Profilim sayfasındaki Hesap bölümünden “Hesabı sil”i seçin. Listeniz, geçmişiniz ve varsa yapımlarınız kalıcı olarak silinir."],
    ] },
    { title: "Üreticiler", items: [
      ["Kendi filmimi nasıl yayınlarım?", `Hesap açın, Stüdyo'ya girip üretici profilinizi oluşturun ve yapımınızı yükleyin.${o.moderation ? " Yeni yapımlar yayına girmeden önce incelenir." : ""}`],
      ["Hangi yapımlar kabul ediliyor?", "Yapay zekâ ile üretilmiş ve yayın hakkı sizde olan film, dizi ve mini diziler."],
      ["Para kazanabilir miyim?", "Para kazanma programı henüz açık değil. Şimdilik izleyici kitlenizi kurabilir, izlenmelerinizi Stüdyo'da görebilirsiniz."],
      ["Hakkımı ihlal eden bir yapım gördüm.", "Yapımın sayfasındaki “Sorun Bildir” düğmesini kullanın ya da Telif Hakkı Bildirimi sayfasındaki adımları izleyin."],
    ] },
    ...(o.email ? [{ title: "Bize ulaşın", items: [["Cevabı burada bulamadım.", `${o.email} adresine yazın.`] as [string, string]] }] : []),
  ];
}
