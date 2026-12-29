import type { DatabaseSync } from "node:sqlite";
import { fold } from "./text";
import type { Kind } from "./types";

/** Göstermelik katalog. Eserler, stüdyolar ve kişiler kurgusaldır. */
const CREATORS: [handle: string, name: string, country: string, bio: string][] = [
  ["kuzey-isigi", "Kuzey Işığı Stüdyo", "Türkiye", "Bilim kurgu ve gerilim dizileri üreten İstanbul merkezli küçük bir ekip."],
  ["dalia-morn", "Dalia Morn", "Meksika", "Eski uygarlıkları ve unutulmuş yolculukları anlatan bağımsız yönetmen."],
  ["atlas-kare", "Atlas Kare", "Türkiye", "Tarih ve fantastik türünde, geniş dünyalar kuran hikâyeler."],
  ["ren-okabe", "Ren Okabe", "Japonya", "Şehirler, yağmur ve tesadüfler üzerine sakin filmler."],
  ["sahra-sesi", "Sahra Sesi", "Mali", "Çölün sözlü anlatılarını sinemaya taşıyan kolektif."],
  ["ince-cizgi", "İnce Çizgi Animasyon", "Türkiye", "Çocuklar ve onlarla birlikte izleyen yetişkinler için animasyon."],
];

type Row = [slug: string, creator: string, kind: Kind, title: string, tagline: string, synopsis: string, genre: string,
  year: number, country: string, maturity: string, dur: number, lettering: string, featured: number, date: string, eps: string[]];

const TITLES: Row[] = [
  ["son-sinyal", "kuzey-isigi", "series", "Son Sinyal", "Uzaydan gelen son mesaj, kendi sesiydi.",
    "Yörüngedeki istasyonda tek başına kalan iletişim subayı Defne, on bir yıl önce susan bir sondadan sinyal alır. Mesajdaki ses kendisine aittir ve henüz yaşamadığı bir günü anlatır.",
    "Bilim Kurgu", 2026, "Türkiye", "13+", 48, "thin", 3, "2026-11-20", ["Sessizlik", "On Bir Yıl", "Yankı", "Karanlık Yüz", "Kendi Sesim", "Eve Dönüş"]],
  ["sis-evi", "kuzey-isigi", "series", "Sis Evi", "Işık her gece aynı saatte yanıyor.",
    "Karadeniz yaylasında yıllardır boş duran bir evin penceresinde ışık belirir. Kayıp ablasını arayan Elif, sisin içine giren son kişinin kendisi olmadığını anlar.",
    "Gerilim", 2026, "Türkiye", "16+", 44, "serif", 0, "2026-10-08", ["Yayla Yolu", "Üçüncü Pencere", "Sisin Sesi", "Anahtar", "Sabah"]],
  ["kara-hilal", "atlas-kare", "series", "Kara Hilal", "Kale düşmeden önce sır düşecek.",
    "Kuşatma altındaki bir sınır kalesinde iki kardeş, surların altındaki geçidi bilen son kişilerdir. Biri kaleyi kurtarmak ister, diğeri içindekileri.",
    "Tarih", 2025, "Türkiye", "16+", 56, "serif", 0, "2026-06-12", ["Kuşatma", "İki Kardeş", "Surların Altı", "Elçi", "Son Gece"]],
  ["yildiz-agaci", "atlas-kare", "series", "Yıldız Ağacı", "Her yaprak, unutulmuş bir isim.",
    "Bin yılda bir çiçek açan ağacın bekçisi Mira, düşen her yaprakla birinin hafızasının silindiğini fark eder. Sıradaki yaprakta kendi adı yazmaktadır.",
    "Fantastik", 2026, "Türkiye", "7+", 42, "serif", 2, "2026-12-04", ["Bekçi", "Mor Mevsim", "İsimler", "Kök", "Bin Yıl"]],
  ["yol-arkadaslari", "ince-cizgi", "series", "Yol Arkadaşları", "Beş kişi, bir minibüs, sıfır plan.",
    "Dedelerinden kalan minibüsü satmak için yola çıkan beş kuzen, alıcının sürekli şehir değiştirdiğini öğrenir. Yol uzadıkça satmaktan vazgeçmek kolaylaşır.",
    "Komedi", 2026, "Türkiye", "7+", 28, "sans", 0, "2026-07-18", ["Kontak", "Yanlış Sahil", "Yedek Lastik", "Alıcı", "Son Durak"]],
  ["kirik-kiyilar", "ren-okabe", "series", "Kırık Kıyılar", "Deniz her şeyi geri getirmez.",
    "Balıkçı kasabasına on yıl sonra dönen Leyla, babasının teknesini bıraktığı yerde bulur. Kasabada kimse teknenin orada ne aradığını konuşmak istemez.",
    "Dram", 2025, "Portekiz", "13+", 47, "sans", 0, "2026-03-22", ["Dönüş", "Tekne", "Gelgit", "Mektuplar"]],
  ["minik-kasifler", "ince-cizgi", "series", "Minik Kaşifler", "Dünyanın en küçük keşif ekibi.",
    "Meraklı Arya ile tamir edilmiş robotu Pil, evlerinin arkasındaki tepede haritalarda görünmeyen bir vadi keşfeder.",
    "Animasyon", 2026, "Türkiye", "Genel", 14, "sans", 0, "2026-08-30", ["Haritasız Vadi", "Pil Uyanıyor", "Bulut Köprüsü", "Gece Çiçekleri"]],

  ["tuz-yolu", "sahra-sesi", "film", "Tuz Yolu", "Kervan geri dönmez, yol döner.",
    "Son tuz kervanına katılan on dört yaşındaki Amadu, babasının izini rüzgârın sildiği bir çölde sürer.",
    "Dram", 2026, "Mali", "7+", 112, "condensed", 1, "2026-11-02", []],
  ["obsidyen", "dalia-morn", "film", "Obsidyen", "Ayna kırıldığında şehir uyandı.",
    "Kaçak kazıda bulunan siyah bir ayna, ormanın altındaki şehrin kapılarını açar. Arkeolog Inés'in gün doğmadan onu yerine koyması gerekir.",
    "Macera", 2026, "Meksika", "13+", 124, "serif", 0, "2026-09-14", []],
  ["yagmurdan-sonra-osaka", "ren-okabe", "film", "Yağmurdan Sonra Osaka", "Aynı şemsiye, iki ayrı akşam.",
    "Bir kafede şemsiyeleri karışan iki yabancı, onları geri vermek için bütün gece birbirini arar.",
    "Romantik", 2025, "Japonya", "Genel", 98, "sans", 0, "2026-05-09", []],
  ["kuzey-sessizligi", "kuzey-isigi", "film", "Kuzey Sessizliği", "Buzun altında biri kapıyı çalıyor.",
    "Kutup istasyonunun son gece bekçisi, donmuş gölün altından gelen düzenli vuruşları kaydetmeye başlar.",
    "Gerilim", 2026, "Norveç", "16+", 106, "thin", 0, "2026-12-11", []],
  ["son-kayikci", "sahra-sesi", "film", "Son Kayıkçı", "Nehir herkesi tanır.",
    "Varanasi'de kırk yıldır kürek çeken Ramesh, son yolcusunun yıllar önce karşıya geçirdiği çocuk olduğunu anlar.",
    "Dram", 2025, "Hindistan", "7+", 101, "serif", 0, "2026-04-17", []],
  ["derin-mavi-arsiv", "dalia-morn", "film", "Derin Mavi Arşiv", "Okyanus hiçbir şeyi unutmadı.",
    "Batık bir kütüphaneyi belgeleyen dalgıç ekibi, rafların arasında dolaşan yaşlı bir balinanın rotasını izler.",
    "Belgesel", 2026, "Yunanistan", "Genel", 88, "condensed", 0, "2026-10-26", []],
  ["demir-ova", "atlas-kare", "film", "Demir Ova", "Tren durmaz. O da durmayacak.",
    "Bozkırı geçen gece treninde kaçırılan kız kardeşi için Aybek, atıyla bir lokomotifi üç gün boyunca kovalar.",
    "Aksiyon", 2026, "Kazakistan", "16+", 117, "condensed", 0, "2026-08-07", []],
  ["altinci-gezegen", "kuzey-isigi", "film", "Altıncı Gezegen", "Yerleşim başarılıydı. Sorun buydu.",
    "Kızıl uydudaki ilk koloninin doktoru, kimsenin hastalanmadığı yüz günün ardından nedenini araştırmaya başlar.",
    "Bilim Kurgu", 2025, "Türkiye", "13+", 129, "thin", 0, "2026-02-13", []],

  ["fenerci", "kuzey-isigi", "mini", "Fenerci", "Fener söndüğünde gemi zaten kıyıdaydı.",
    "Fırtınalı bir gecede görevi devralan fener bekçisi, defterde kendinden önceki yedi bekçinin de aynı cümleyi yazdığını görür.",
    "Gerilim", 2026, "İrlanda", "16+", 36, "serif", 0, "2026-12-18", ["Nöbet", "Yedi Defter", "Kıyı"]],
  ["balonlar-kalkmadan", "ince-cizgi", "mini", "Balonlar Kalkmadan", "Gün doğumuna kırk dakika.",
    "Kapadokya'da bir balon pilotu ile küs olduğu oğlu, rüzgâr izin verene kadar aynı sepetin başında beklemek zorundadır.",
    "Dram", 2026, "Türkiye", "Genel", 24, "sans", 0, "2026-11-27", ["Kırk Dakika", "Rüzgâr", "İlk Işık", "Kalkış"]],
  ["bin-fener", "ren-okabe", "mini", "Bin Fener", "Her dilek bir borçtur.",
    "Hoi An'da fener ustasının torunu Linh, nehre bırakılan dileklerin sahiplerine geri döndüğünü keşfeder.",
    "Fantastik", 2025, "Vietnam", "7+", 32, "serif", 0, "2026-09-29", ["Usta", "Nehir", "Borç"]],
  ["kutup-postasi", "ince-cizgi", "mini", "Kutup Postası", "En uzak adrese son mektup.",
    "Dünyanın en kuzeyindeki postanede, on dört yıldır teslim edilemeyen bir mektup nihayet yola çıkar.",
    "Macera", 2026, "Finlandiya", "Genel", 22, "sans", 0, "2026-12-22", ["Son Mektup", "Kızak Yolu", "Adres"]],
  ["golge-tiyatrosu", "atlas-kare", "mini", "Gölge Tiyatrosu", "Perde inince gölgeler kalır.",
    "Eski bir hayalînin tasvirleri, ustaları uyuduğunda yarım kalan oyunu kendi başlarına tamamlar.",
    "Fantastik", 2025, "Türkiye", "7+", 30, "serif", 0, "2026-04-03", ["Perde", "Tasvir", "Işık", "Son Oyun"]],
  ["sehir-uyurken", "kuzey-isigi", "mini", "Şehir Uyurken", "Tanık yok. Sadece pencereler var.",
    "Gece vardiyasındaki bir dedektif, aynı anda ışığı sönen on iki pencerenin arasındaki bağı bulmaya çalışır.",
    "Suç", 2026, "Türkiye", "16+", 38, "condensed", 0, "2026-07-05", ["On İki Pencere", "Vardiya", "Köprü", "Şafak"]],
];

/** En çok izlenenler sırası gerçek izlenmeler birikene kadar bu sırayla başlar. */
const RANK = ["son-sinyal", "obsidyen", "kara-hilal", "yol-arkadaslari", "sehir-uyurken", "demir-ova", "yildiz-agaci", "sis-evi", "altinci-gezegen", "bin-fener"];

export const searchText = (...parts: string[]) => fold(parts.join(" "));

export function seed(d: DatabaseSync) {
  const ids = new Map<string, number>();
  const c = d.prepare("INSERT INTO creators(handle,name,country,bio) VALUES(?,?,?,?)");
  for (const r of CREATORS) ids.set(r[0], Number(c.run(...r).lastInsertRowid));
  const t = d.prepare(`INSERT INTO titles(slug,creator_id,kind,title,tagline,synopsis,genre,year,country,maturity,duration_min,lettering,
    featured,publish_at,status,cover,backdrop,trailer,video,demo_rank,search) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,'published',?,?,?,?,?,?)`);
  const e = d.prepare("INSERT INTO episodes(title_id,number,title,duration_min,video) VALUES(?,?,?,?,?)");
  for (const [slug, cr, kind, title, tag, syn, genre, year, country, mat, dur, let_, feat, date, eps] of TITLES) {
    const clip = `/clips/${slug}.mp4`;
    const name = CREATORS.find((x) => x[0] === cr)![1];
    const id = Number(t.run(slug, ids.get(cr)!, kind, title, tag, syn, genre, year, country, mat, dur, let_, feat, date,
      `/art/${slug}-afis.webp`, `/art/${slug}-genis.webp`, clip, eps.length ? null : clip,
      RANK.includes(slug) ? RANK.length - RANK.indexOf(slug) : 0, searchText(title, genre, country, name)).lastInsertRowid);
    if (slug === "son-sinyal") d.prepare("UPDATE titles SET focus_wide=8,focus_tight=53 WHERE id=?").run(id);
    eps.forEach((n, i) => e.run(id, i + 1, n, dur, clip));
  }
}
