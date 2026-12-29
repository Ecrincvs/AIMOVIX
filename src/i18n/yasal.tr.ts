export type Info = { name: string; address: string; email: string };
export type LegalPage = { title: string; body: [heading: string, text: string[]][] };
export const LEGAL = ["kullanim-sartlari", "kvkk", "cerezler", "telif", "iletisim"] as const;
export type LegalSlug = (typeof LEGAL)[number];

/** Yasal sayfa taslakları. Sitenin gerçekten yaptığı işlere göre yazılmıştır; yayından önce avukat kontrolü gerekir. */
export const legalTr = ({ name, address, email }: Info): Record<LegalSlug, LegalPage> => {
  const who = name || "[Şirket adı yazılacak]", mail = email || "[İletişim e-postası yazılacak]", where = address || "[Adres yazılacak]";
  return {
    "kullanim-sartlari": { title: "Kullanım Şartları", body: [
      ["Hizmet", [`AIMOVIX, yapay zekâ ile üretilmiş film, dizi ve mini dizilerin yayınlandığı bir platformdur. Hizmeti ${who} sunar.`, "Hesap açmadan izleyebilirsiniz. Liste, takip ve yayınlama için hesap gerekir."]],
      ["Hesabınız", ["Hesap bilgilerinizin doğru olması ve şifrenizi korumanız sizin sorumluluğunuzdadır.", "Hesabınızı profil sayfasından istediğiniz zaman silebilirsiniz."]],
      ["Yapım yayınlamak", ["Yalnızca yapay zekâ ile üretilmiş ve yayınlama hakkına sahip olduğunuz yapımları yükleyebilirsiniz.", "Yapımın hakları sizde kalır. Yapımınızı AIMOVIX'te göstermek, farklı görüntü kalitelerine çevirmek ve platformun içinde tanıtmak için bize izin verirsiniz. Yapımı sildiğinizde bu izin sona erer.", "Yeni yapımlar yayından önce incelenebilir."]],
      ["Yasak içerik", ["Şunları yükleyemezsiniz: başkasının telif hakkını ihlal eden içerik; bir kişinin yüzünü ya da sesini izinsiz kullanan içerik; çocukların güvenliğini tehlikeye atan içerik; cinsel içerik; şiddeti ya da nefreti özendiren içerik; gerçek olaymış gibi sunulan yanıltıcı içerik.", "Bu kurallara uymayan yapımlar kaldırılır, hesap kapatılabilir."]],
      ["Sorumluluk ve değişiklikler", ["Hizmet kesintisiz ya da hatasız olmayabilir. Yasadan doğan tüketici haklarınız saklıdır.", "Şartlar değişirse yeni metni bu sayfada yayınlarız."]],
    ] },
    kvkk: { title: "KVKK Aydınlatma Metni", body: [
      ["Veri sorumlusu", [`6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında veri sorumlusu ${who}. Adres: ${where}. E-posta: ${mail}.`]],
      ["Hangi verileri işliyoruz", ["Hesap: adınız, e-posta adresiniz, açtığınız profillerin adları ve şifreniz ile PIN'lerinizin geri çevrilemeyen özeti.", "Kullanım: izleme geçmişiniz ve süreniz, listeniz, beğenileriniz, takip ettikleriniz ve siteye hangi bağlantıdan geldiğiniz.", "Üreticiler: profil bilgileri ve yüklenen dosyalar.", "Üye olmayanlar: aynı izlenmeyi iki kez saymamak için rastgele bir ziyaretçi numarası. Bağlantı adresi denetimi açıksa IP adresiniz yalnızca günlük değişen bir anahtarla özetlenerek tutulur."]],
      ["Neden işliyoruz", ["Hesabınızı açmak ve hizmeti sunmak (sözleşmenin kurulması ve ifası).", "İzlenmeleri doğru ölçmek, kötüye kullanımı önlemek ve güvenliği sağlamak (meşru menfaat).", "Yasal yükümlülükleri yerine getirmek.", "Yeni yapım e-postaları göndermek (yalnızca siz açarsanız, açık rızanızla)."]],
      ["Kimlerle paylaşıyoruz", ["Verilerinizi satmayız. Barındırma ve e-posta hizmeti aldığımız kuruluşlar ile yasal olarak yetkili kurumlar dışında kimseyle paylaşmayız.", "[Kullanılan hizmet sağlayıcılar ve varsa yurt dışına aktarım burada yazılacak.]"]],
      ["Ne kadar saklıyoruz", ["Hesap verileri, hesabınızı silene kadar saklanır. Sildiğinizde izlenme sayıları sizinle bağı koparılarak kalır.", "Günlük veritabanı yedekleri 7 gün sonra silinir."]],
      ["Haklarınız", [`Kanunun 11. maddesi uyarınca verilerinizin işlenip işlenmediğini öğrenme, bilgi isteme, düzeltilmesini ya da silinmesini isteme ve itiraz etme hakkınız vardır. Başvurularınızı ${mail} adresine gönderebilirsiniz.`]],
    ] },
    cerezler: { title: "Çerezler", body: [
      ["Kullandığımız çerezler", ["aimovix_oturum: girişinizi açık tutar. 30 gün.", "aimovix_misafir: üye olmayan izleyicinin aynı izlenmesini iki kez saymamak için rastgele numara. 180 gün.", "aimovix_yas: 18 yaş onayınızı hatırlar. 180 gün.", "aimovix_dil: dil seçiminizi hatırlar.", "aimovix_hiz: seçtiğiniz oynatma hızını hatırlar. Çerez değildir, tarayıcınızda tutulur ve sekmeyi kapatınca silinir."]],
      ["Tarayıcı deposu", ["aimovix_kaynak: siteye hangi bağlantıdan geldiğinizi tutar. Sekmeyi kapatınca silinir."]],
      ["Reklam ve izleme", ["Reklam çerezi ya da başka şirketlerin izleme aracını kullanmıyoruz."]],
      ["Nasıl silersiniz", ["Çerezleri tarayıcınızın ayarlarından silebilirsiniz. Oturum çerezini silerseniz yeniden giriş yapmanız gerekir."]],
    ] },
    telif: { title: "Telif Hakkı Bildirimi", body: [
      ["Hakkınız ihlal edildiyse", ["Yapımın sayfasındaki “Sorun Bildir” düğmesini kullanın ya da bize yazın.", `E-posta: ${mail}`]],
      ["Bildirimde neler olmalı", ["Adınız ve iletişim bilginiz.", "Hak sahibi olduğunuz eser ve bunu gösteren belge ya da bağlantı.", "AIMOVIX'teki yapımın bağlantısı.", "Bilgilerin doğru olduğuna dair beyanınız."]],
      ["Sonra ne olur", ["Bildirimi inceleriz. Haklı bulursak yapımı kaldırır ve üreticiye gerekçesini bildiririz. Üretici itiraz edebilir."]],
    ] },
    iletisim: { title: "İletişim", body: [
      ["Bize ulaşın", [`E-posta: ${mail}`, `İşletmeci: ${who}`, `Adres: ${where}`]],
      ["Bir yapımla ilgili sorun", ["Yapımın sayfasındaki “Sorun Bildir” düğmesi en hızlı yoldur."]],
    ] },
  };
};
