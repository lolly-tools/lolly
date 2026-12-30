# Yedek yazı tipleri

Bir tasarım sisteminin yazı tipleri bir harfi çizemediğinde Lolly, harfi açık bir Noto yazı tipiyle çizer; böylece dışa aktarma harfi görsel yerine vektör dış çizgi olarak korur. Lolly Demo'nun yazı tipleri, başlıklar için Outfit ve metin için SUSE, Kiril, Yunan, Arap, İbrani, Devanagari, Bengal, Tay, Çin, Japon veya Kore harflerini içermez.

Tasarım sisteminin yazı tipleri, listelendikleri sırayla her zaman önce gelir. Outfit Vietnamca harfleri içermez; bu yüzden Vietnamca bir başlık bunları Lolly Demo'nun listesindeki sonraki yazı tipi olan SUSE'den alır. Yedek yazı tipi, yalnızca bu yazı tiplerinin hiçbirinin çizemediği karakterleri çizer. Bir marka yazı tipi, başka bir yazı sistemindeki sözcüğün içinde bile, Çin karakterleri dahil sahip olduğu her harfi, rakamı ve işareti korur.

<!--i:eti-package-->
## Pakette neler var

Tümü Google Fonts'tan sabitlenmiş bir commit'ten alınan on beş yazı tipi. Her dosya indirme boyutuyla gösterilir.

| Yazı sistemi | Yazı tipi | Sürüm | İndirme |
|---|---|---|---|
| Urduca ve Farsça harfler dahil Arap | Noto Sans Arabic | 2.012 | 211 KB |
| İbrani | Noto Sans Hebrew | 3.001 | 37 KB |
| Devanagari (Hintçe, Marathice, Nepalce) | Noto Sans Devanagari | 2.007 | 151 KB |
| Bengal | Noto Sans Bengali | 3.011 | 139 KB |
| Tay | Noto Sans Thai | 2.002 | 62 KB |
| Kiril | Noto Sans, Kiril harfleri | 2.015 | 115 KB, italik 132 KB |
| Yunan | Noto Sans, Yunan harfleri | 2.015 | 77 KB, italik 83 KB |
| Vietnamca ve diğer aksanlı harfler dahil Latin | Noto Sans, Latin harfleri | 2.015 | 316 KB, italik 350 KB |
| Basitleştirilmiş Çince, GB 2312 karakterleri | Noto Sans SC | 2.004 | 2,0 MB |
| Geleneksel Çince, Big5 karakterleri | Noto Sans TC | 2.004 | 3,8 MB |
| Japonca, Shift_JIS karakterleri | Noto Sans JP | 2.004 | 2,2 MB |
| Korece, her Hangul hecesi ve KS X 1001 karakterleri | Noto Sans KR | 2.004 | 2,5 MB |

Her yazı tipi kalınlık eksenindeki tüm kalınlıkları korur; böylece kalın bir Çince, Japonca veya Korece başlık kalın görünür. Noto Sans yazı tiplerinin genişlik ekseni normalde sabitlenmiştir; bu, her dosyanın boyutunu yarıya indirir. Çince, Japonca ve Korece yazı tiplerinde genişlik ekseni yoktur. Noto Sans yazı sistemine göre bölünmüştür; bu yüzden Kiril alfabesindeki bir sözcük yalnızca Kiril harflerini indirir. Dış çizgiler özgün kaynaktakiyle aynıdır.

::: details Yazı tiplerinin yeri ve nasıl derlendikleri
Yazı tipleri tek bir ortak klasörde, `community/fallback-fonts` içindedir ve emoji setleri gibi `/catalog/packs/fallback-fonts/` yolundan her tasarım sistemine sunulur. `scripts/import-fallback-fonts.ts`, dosyaları `scripts/data/fallback-fonts.json` içinde sabitlenmiş kaynak yazı tiplerinden derler, her kaynak dosyayı kayıtlı SHA-256 değeriyle denetler ve lisans metinlerini yazı tiplerinin yanına yazar.
:::

<!--i:eti-globe-->
## Çince, Japonca ve Korece

Kırpılmamış bir Çince, Japonca veya Korece yazı tipi 9,6 MB ile 17,8 MB arasındadır. Her biri kendi ulusal karakter kümesiyle ve düz metindeki noktalama işaretleri, kana, tam genişlikli biçimler ve sembollerle sınırlanır:

- Basitleştirilmiş Çince: GB 2312, yaygın 6.763 hanzi ve sembolleri, toplam 7.522 karakter.
- Geleneksel Çince: Big5, 13.053 hanzi ve sembolleri, toplam 13.629 karakter. Hong Kong Ek Karakter Kümesi dahil değildir.
- Japonca: Windows ve web'in okuduğu biçimiyle Shift_JIS, yani 髙 ve 﨑 gibi adların ihtiyaç duyduğu NEC ve IBM ekleriyle JIS X 0208, tüm kana ve yarım genişlikli katakana, toplam 7.432 karakter.
- Korece: 11.172 Hangul hecesinin tümü ve 4.888 hanja içeren KS X 1001, toplam 17.082 karakter.

Bu dört yazı tipi, tasarım sisteminin yazı tiplerinin ve yukarıdaki yazı tiplerinin çizdiği Latin, Yunan ve Kiril harflerini dışarıda bırakır. Kümeler, Encoding Standard'ın sabitlenmiş bir commit'teki dizin dosyalarından gelir; bu yüzden yeniden derleme aynı dosyaları verir.

Çince, Japonca ve Korece karakterlerinin çoğunu paylaşır ama birçoğunu farklı çizer. Örneğin 直, Çincede bir şekilde, Japoncada başka bir şekilde yazılır. Bir metin parçası, ortak karakterlerinin tamamını bu yazı tiplerinden yalnızca birinden alır, asla ikisinden almaz. Lolly yazı tipini şu sırayla seçer:

1. Parçanın dili; kendi öğesinin veya belgede onu çevreleyen en yakın öğenin `lang` değerinden alınır. Sertifikanın Language ayarı gibi bir aracın dil ayarı bunu belirler. Lolly'nin kendi arayüzünün dili ve tasarım sisteminin dili sayılmaz, böylece belge herkes için aynı şekilde dışa aktarılır.
2. Parçanın yazı sistemi: kana Japonca, Hangul Korece demektir. Parçada ikisi de yoksa Lolly belgeyi okur; böylece Japonca bir belgede yalnızca kanji içeren bir başlık Japonca çizilir. Hem kana hem Hangul içeren bir belge bu adımda bir şey belirlemez.
3. Parçada, yoksa belgede, 體 veya 說 gibi yalnızca Geleneksel Çincenin kullandığı bir karakter Geleneksel Çince demektir. Aynı metinde yalnızca Basitleştirilmiş Çincenin kullandığı bir karakter de varsa bu kural geçmez.
4. Aksi hâlde Basitleştirilmiş Çince.

Seçilen yazı tipinde olmayan bir karakter diğer üç yazı tipinden asla alınmaz. Görsel olarak kalır. Japonca olarak işaretlenmiş bir satırdaki Korece sözcükler gibi, seçilen yazı tipinde olmayan kana veya Hangul yine de Japonca veya Korece yazı tipinden gelebilir; ancak yalnızca o yazı tipi satırın hiçbir ortak karakterini çizmeyecekse.

Sayfada, bu dillerden ikisini içeren bir tuval iki yazı tipini de listeler ve tarayıcı ortak karakterleri ilkiyle çizer. Dışa aktarma her parçayı kendi yazı tipiyle çizer.

<!--i:eti-download-->
## Yazı tipi ne zaman indirilir

Belgede, tasarım sistemindeki hiçbir yazı tipinin çizemediği bir karakter bulunana kadar hiçbir şey indirilmez. İngilizce bir satırdaki ★ veya ※ gibi bir sembol asla Çince, Japonca veya Korece yazı tipi indirmez.

Bir belge ilk kez yedek yazı tipine ihtiyaç duyduğunda Lolly yalnızca o yazı tipini indirir ve cihazında tutar. Japonca bir belge yalnızca 2,2 MB'lık Japonca yazı tipini, Geleneksel Çince bir belge ise 3,8 MB'lık Geleneksel Çince yazı tipini indirir. Bundan sonra yazı sistemi çevrimdışı çizilir ve katalog temizlendiğinde yazı tipi kalır. Yazı tipi, yüklediğin yazı tiplerinin arasında değil, kataloğun dosyalarıyla birlikte tutulur ve markanın yazı tipi listesinde görünmez.

Komut satırı, terminal uygulaması ve MCP sunucusu aynı dosyaları diskten okur; bu yüzden indirme gerekmez.

<!--i:eti-eye-->
## Sayfada ve dışa aktarmada

Sayfa, dışa aktarmayla aynı yedek yazı tipini kullanır, böylece bu harfleri içeren bir satırın genişliği ikisinde de aynıdır. Lolly yalnızca o tuvalde, yedek yazı tipini tasarım sisteminin kendi yazı tiplerinden sonra ve bütün sistem yazı tiplerinden önce ekler. Stillerinde veya öğelerinde kendi yazı tipi listesini belirleyen bir araç da yedek yazı tipini aynı yerde alır. Tasarım sisteminin karşıladığı bir tuvalin yazı tipi listesi değişmez.

Yazı tipi listesi `system-ui` veya Helvetica gibi bir sistem yazı tipiyle başlıyorsa sayfa listeyi olduğu gibi bırakır; çünkü dışa aktarma o metni tasarım sisteminin yazı tipleriyle çizerken sayfa böyle yapmaz.

PDF'te sözcükler, metin ayarı ne olursa olsun yedek yazı tipinde anahata dönüşür, çünkü canlı PDF metni gömülü yazı tipinde olmayan bir yazı sistemini gösteremez. SVG, EMF, EPS, DXF ve WMF'te, metin anahata dönüştürüldüğünde onlar da dönüşür. Metin canlı tutulduğunda onları okuyucunun kendi yazı tipleri çizer. Dışa aktarmanın bir bölümünü yedek yazı tipi çizdiyse dışa aktarma paneli şuna benzer bir not gösterir:

> Japonca metin Noto Sans JP ile çizilir; çünkü bu tasarım sisteminin yazı tipleri o harfleri içermiyor.

Komut satırı aynı cümleyi not olarak yazdırır.

<!--i:eti-image-->
## Neler görsel olarak kalır

Dört ulusal setin dışındaki bir karakterin, örneğin 𠮷 veya Hong Kong'a özgü ek bir karakterin yedek yazı tipi yoktur. PDF'te böyle bir metnin bulunduğu satır 300 dpi görsel olarak girer ve dışa aktarma paneli yazı sistemlerini listeler. SVG'de parça canlı metin kalır ve okuyucunun kendi yazı tipleriyle çizilir.

::: details EPS, WMF ve EMF dışa aktarmalarında
**Outline fonts** açık olan EPS, WMF veya EMF'te başvurulacak canlı metin yoktur; bu yüzden metin parçası burada da 300 dpi görsel olarak eklenir. Görsel, metnin rengini yalnızca harflerin olduğu yerde boyar; böylece arka plan görünür. Dışa aktarma paneli yazı sistemlerini listeler. Görsel yalnızca dik çizilir; bu yüzden döndürülmüş veya eğilmiş bir metin parçası, parçayı alıntılayan bir mesajla dışa aktarmayı durdurur. WMF veya EMF'te görsel, maske ve boyamadan oluşan bir bitmap işlem çiftidir. Microsoft Office ve LibreOffice bunları amaçlandığı gibi çizer. Inkscape gibi bunları yok sayan bir uygulama, sözcükleri beyaz bir kutu üzerinde gösterir.

**Ana hat yazı tipleri** kapalı bir EMF, böyle bir parçayı okuyucunun kendi yazı tiplerinin çizdiği canlı metin olarak tutar. İstisna, harf aralığı olan metin gibi canlı EMF metninin gösteremediği parçalardır. Lolly o parçayı anahata dönüştürür, bu yüzden hiçbir yazı tipinin çizemediği bir parça orada da görsel olarak girer.
:::

::: warning DXF dışa aktarması, hiçbir yazı tipinin çizemediği metinde durur
DXF, dış çizgilere ihtiyaç duyan kesim makinelerine ve CAD yazılımlarına gider; bu yüzden hiçbir yazı tipinin çizemediği bir metin parçası DXF dışa aktarmasını durdurur. Mesaj parçayı alıntılar ve yazı sistemini belirtir. O harfleri içeren bir yazı tipi ekle veya SVG ya da PDF dışa aktar.
:::

<!--i:eti-checklist-->
## Dışa aktarmadan önceki denetim

Lolly Design'ın **Before you export** kartı ve `lolly check` komutunun `render` denetimleri, hiçbir yazı tipinin çizemediği metinleri bildirir. Yedek yazı tiplerini, dışa aktarmanın yaptığı gibi, aynı yazı tipi bazındaki karakter listelerinden hesaba katarlar; bu yüzden yedek yazı tipinin çizdiği metin bildirilmez. Tamil gibi yedek yazı tipi olmayan bir yazı sistemi ve ulusal kümelerin dışındaki bir Çince, Japonca veya Korece karakter yine de bildirilir; çünkü dışa aktarma bunları görsel veya canlı metin olarak çizer ve DXF dışa aktarması bunlarda durur. Denetim bu listeleri katalogdan okur ve hiçbir yazı tipi indirmez.

<!--i:eti-stamp-->
## Lisanslar ve kaynak belirtimleri

Her yedek yazı tipi SIL Open Font License 1.1 altındadır. Her katalog girdisi bu lisansı, lisans metninin sağlama değeriyle birlikte kaydeder; böylece [Yaratıcı haklar ve atıflar](/info/creative-rights.html) sayfasındaki hak kuralları lisansı diğer yazı tiplerininki gibi okur. Lisans metinleri yazı tiplerinin yanındadır. Noto Sans dosyalarında Reserved Font Name yoktur. Çince, Japonca ve Korece yazı tipleri Adobe'nindir ve Source adını saklı tutar. Kesilmiş dosyalar, bu adı kullanmayan Noto adlarını korur.

Lisansın koşulları, bu yazı tipleriyle yapılan belgelere uygulanmaz. Dışa aktarılan dosya, tasarım sisteminin kendi yazı tiplerinde olduğu gibi yalnızca kullandığı harflerin anahatlarını içerir. Lolly yedek yazı tipi için yazı tipi programı, atıf satırı veya yeni bir kimlik bilgisi girdisi eklemez.
