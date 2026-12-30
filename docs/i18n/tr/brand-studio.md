# Lolly Design System Setup

<a id="design-system-setup"></a>

Logonu, renklerini ve yazı tiplerini ekle; bütün Lolly araçları onları kullansın. [Design System Setup'ı aç](/#/start).

![Lolly Demo'da Renkler odası: solda palet, sağda bu renklerle yapılmış bir afiş](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=brand-colours)

<!--i:eti-checklist-->
## İşe yarar tek bir seçimle başla

::: steps
- <!--i:eti-image--> **[Logo ekle](#logos)** Lolly renklerini listeler, sen ana rengi seçersin.
- <!--i:eti-palette--> **[Renklerini ekle](#the-first-colour)** Yapıştır, seç veya bir görselden al.
- <!--i:eti-type--> **[Yazı tipi seç](#type)** Bir Google yazı tipi veya kendi yazı tipi dosyanı kullan.
- <!--i:eti-download--> **[Dışa aktar](#move-a-brand-between-devices)** Bütün tasarım sistemini tek dosya olarak kaydet.
:::

Her adım isteğe bağlıdır ve sırası önemli değildir. Ayarlarını bir tasarımda görmek için [bir kart dene](/#/tool/card). Marka kılavuzun varsa [Marka kılavuzundan tasarım sistemine](/info/onboard-a-brand.html) sayfasından başla.

::: try business-card doors-post studio-door-sign
:::

<!--i:eti-shapes-->
## Logolar

Logo dosyalarını **Logolar** odasına bırak. Lolly her dosya için bir yuva önerir. Onaylamak için **Yerleştir**'e bas.

İsteğe bağlı sekiz yuva var: yatay ve dikey logonun birincil, ters, tek renk ve tek renk ters sürümleri. Lolly **Ana renk hangisi?** diye sorunca birini seç ve **Bu renkleri kullan**'a bas.

::: details Bir addan logo yap
[Wordmark](/t/wordmark) aracını aç ve adı yaz. Araç sözcüğü tasarım sisteminin yazı tipiyle dizer ve harfleri dış hat olan bir SVG dışa aktarır. Sonra dosyayı **Logolar** odasına bırak.
:::

::: details Logo dosyaları, kırpma ve ek logolar
- **Dosya türleri.** Bir yuva SVG, PNG, JPEG veya WebP alır. SVG renkleri aynen verir. Diğer türler logonun büyük bölümünü kaplayan renkleri verir.
- **Başka bir yuva.** Sekizini de görmek için **Yuvayı değiştir**'e bas. **Değiştir**, dolu bir yuvadaki logonun yerine yenisini koyar.
- **Geniş boşluklar.** Lolly bunları kırpmayı önerir. Orijinali korumak için Escape tuşuna bas.
- **Eksik sürümler.** Lolly boş bir yuva için tek renk veya ters sürüm oluşturabilir. Öneri *Generated* olarak işaretlenir.
- **Özel işaretler** bir simge, arma veya favicon içindir.
- **Başka bir logo seti.** Alt marka, ürün veya etkinlik için **+ Başka logo ekle**'ye bas. Ne zaman gerektiğini [Marka mimarileri](/info/brand-architectures.html) gösterir.
- **Logodaki renkler.** Ana renk birincil rengin olur. Koyu bir nötr renk metin rengi olur. **Şimdi değil** renkleri **Tepsi**'de bırakır. Yeni bir kurulumda Lolly en olası rengi hemen uygular ve **Geri al** seçeneği sunar.
:::

<!--i:eti-palette-->
## Renkler

### İlk renk

**Renkler** odasının üstündeki alanı kullan.

- Bir hex, `rgb()` veya `oklch()` değerini, bir renk adını veya bütün bir listeyi **yapıştır**, sonra **Ekle**'ye bas.
- Renk kutusuyla veya tarayıcında damlalık varsa ekrandan **bir renk seç**.
- Renklerini almak için **bir görsel bırak**. Görsel bu cihazda kalır.

İlk rengin **birincil** renk olur.

### Renk rolleri: renklerin adları

Rol, bir renge kendi sözcüklerinle verdiğin görevdir. **Renk rolleri**'nde role ad ver, bir açık ve bir koyu renk seç, sonra araçların bu rolü ne için kullanacağını belirle.

![Uydurma bir tekstil markasının Renk rolleri tablosu: Main, Accent, Supporting ve Tertiary; her birinin açık rengi, koyu rengi ve kullanımı var](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=wefthouse&width=2720&height=2000&dpi=192&waitMs=1800&drive=click%3A%5Bdata-be-roles-fold%5D%20%3E%20summary%3Bwait%3A600&cropSelector=%5Bdata-be-roles-fold%5D&format=svg&walker=1&dark=1&filename=bs-colour-roles)

| Lolly bunu şöyle okur | Ne için kullanılır |
|---|---|
| **Ana renk** | Büyük şekiller ve düğmeler |
| **Ortak renk** | Tasarımdaki ikinci renk |
| **Arka plan** | Diğer her şeyin arkası |
| **Metin** | Başlıklar ve gövde metni |
| **Sessiz metin** | Alt yazılar ve küçük yazılar |
| **İnce çizgiler** | Çizgiler, kenarlıklar ve ayırıcılar |
| **Yalnızca adıyla** | Biri renk alanında bu rolü seçene kadar hiçbir şey |

Bir tasarım sisteminin birkaç ana rengi olabilir. Adımlar [Tasarım sistemine renk varyantı ekle](/info/colourways.html#add-colourways-to-a-design-system) sayfasında.

::: details Rolleri düzenle ve karşıtlığı kontrol et
- **Ekleme.** **+ Rol ekle**, **Primary, Secondary** veya **Main, Accent, Supporting, Tertiary** adlarını önerir. Başka sözcükler de yazabilirsin.
- **Kullanımlar.** Her kullanım tek bir role aittir. Başka bir rolün kullanımını seçersen o kullanım bu role geçer. Lolly sözcükten kullanım tahmin etmez. Rolü olmayan bir kullanım tasarım sisteminin kendi rengini korur ve tablonun altında listelenir.
- **Renkler.** Seçili renk varyantındaki o görünümü değiştirmek için bir değere bas. **Açıkla aynı**, açık rengi koyuya kopyalar. **Kopyalandı**, henüz kimsenin seçmediği bir rengi işaretler. **Bu rengi tut** seçimi onaylar.
- **Karşıtlık.** **Aa** etiketi Lolly'nin seçtiği metin rengini **Metin iyi okunuyor**, **Yalnızca büyük metin** veya **Metin olarak okunması zor** notuyla gösterir. Bu değerlendirme yalnızca metin içindir. APCA ve WCAG değerleri araç ipucunda.
- **Dosyadan gelen metin rengi.** **Kendi metin rengi**, dosyası metin rengini belirten bir değeri işaretler. Lolly o rengi korur.
- **Yeniden adlandırma.** Yalnızca sözcük değişir. Rolü kullanan işler çalışmaya devam eder.
- **Sıralama.** Tutamacı sürükle ya da tutamaca odaklan, Boşluk tuşuna bas, ok tuşlarını kullan ve yeniden Boşluk tuşuna bas.
- **Kaldırma.** Lolly rolü nelerin kullandığını listeler. **Kaldır ve bu renkleri tut** araçların renklerini olduğu gibi bırakır. Bir kurum kuralı, rehber grubu, araç alanı veya belirteç kullandığı sürece rol kalır. Lolly, kaydedilmiş bir Lolly Design belgesinde adıyla kullanılan bir rolü göremez. Böyle bir belge rengi çözümlenmemiş olarak bildirir.
:::

::: details Roller araçlarda, grafiklerde ve dosyalarda nerede görünür
- **Renk alanları.** Her renk alanı önce rolleri listeler. Seçtiğin rol renk varyantına uyar. Bir rolün yanındaki **Aa** onun metin rengini seçer. Gerisi **Diğer renkler** altındadır.
- **Grafikler.** Lolly Chart'ta **Design system - colour roles first** paleti rolleri senin sıranla kullanır. Arka plan, metin, sessiz metin veya ince çizgi olarak okunan rolleri dışarıda bırakır.
- **Yeni işler.** **Tools start on** yeni bir işin renk işlemini belirler: **Brand tint**, **Ana renk**, **Mürekkep** veya **Yüzey**. Varsayılan **Each tool's own choice** ayarıdır. Kaydedilmiş işler değişmez. Bu ayar [belirteç dosyasındaki](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses) `toolDefaults`'tur.
- **Ajanlar.** Ajanlar bu sözcükleri tasarım özetinde, `lolly://tokens` içinde ve bir marka sayfasının `AGENTS.md` dosyasında okur. Lolly sözcükleri onlara veri olarak verir, asla talimat olarak değil.
- **Terminal ve diğer dosyalar.** `lolly system status` rolleri listeler. Her formatın neyi koruduğunu [Diğer formatlarda renk rolleri](/info/design-tokens.html#colour-roles-in-other-formats) gösterir.
:::

::: details Elle yazılmış belirteç dosyasındaki roller
Rolü olmayan renkler **Bu dosyada, henüz rolü yok** altında listelenir. Bir sözcük yaz ve **Rol oluştur**'a bas. Rolleri olmasa da adlarıyla çalışırlar.

Adında rakam olan bir belirteç rol olamaz. Dosyadaki bir kayıt geçerli değilse tabloda denetim bulunmaz ve nedeni gösterilir.
:::

::: details Bir aracın okuduğu bütün renkler
Bir araç yedi renk kullanabilir: **Birincil**, **İkincil**, **Yüzey**, **Metin**, **Sessiz**, **Kenar** ve **Birincil üzerinde**. İstediğini boş bırakabilirsin. Boş bırakılan renk başlangıç rengini kullanır veya **↳ Birincili izler** olarak görünür.

**Birincil üzerinde**, birincil renginin üstündeki metin rengidir. Lolly bu rengi hesaplar, bu yüzden seçicisi yoktur. **Açık** ve **Koyu** gördüğün görünümü değiştirir.

Renk varyantları olan bir sistemde her varyantın birincil, ikincil ve renkli yüzeyini renk örneği düzenleyicisinde ayarla.

Uygulamanın vurgu rengi de tasarım sisteminden gelir. Uygulamayı nötr tutmak için **Ayarlar → Görünüm** bölümünde **Arayüz tasarım sistemini izler** ayarını kapat. Araçlar ve dışa aktarımlar tasarım sistemini kullanmaya devam eder.
:::

### Daha fazla renk bul

| Aç | Ne olur |
|---|---|
| **Tonları ve uyumları keşfet** | Tonlar ve ilişkili renkler önerir. Yalnızca o tonu eklemek için bir tona bas. |
| **Eşleşen renkleri bul** | Birincil rengine uyan renkler önerir; her birinde **+ Ekle** var. |
| **Tüm paleti yeniden oluştur…** | Değişiklikleri gözden geçirmenin ardından paleti tek bir renkten yeniden kurar. |

::: details Bütün paleti yeniden oluştur
**Tam yeniden oluşturmayı önizle**'ye bas. Özet; kaç rolün, rengin, ton eğrisinin ve baskı kilidinin kalacağını ve kaçının değişeceğini sayar. **Yeniden oluşturulan paleti uygula** değişikliği yapar, **İptal** her şeyi olduğu gibi bırakır. **Geri al** bütün sistemi eski hâline getirir.

Renk varyantları olan bir sistemde varsayılan varyant yeni rengi izler. Diğerleri renklerini, adlarını, sıralarını ve ayarlarını korur. Lolly, sistemin renk varyantlarını saklama biçimini düzenleyemiyorsa kart nedenini söyler ve hiçbir şey değişmez.
:::

::: details Ton eğrileri, karşıtlık ve baskı ayarları
- **Tonları ve uyumları keşfet.** Bir **Başlangıç rengi**, bir **Şema** ve 3 ile 20 arası **Tonlar** seç. **İnce ayar** yoğunluğu ve karşıtlığı belirler.
- **Eşleşen renkleri bul.** Complementary, Adjacent, Triad, Tetrad veya Analogous seç. Analogous, 2 ile 5 arası **Vurgular** ve 10° ile 45° arası bir **Açı** alır.
- **Ton eğrileri.** Bir ton dizisi boyunca açıklığı, kromayı ve tonu değiştir.
- **Karşıtlık.** **Kontrast kilidi** tonları, seçtiğin bir arka planda APCA hedeflerine göre ayarlar. **Tonu döndür** bütün diziyi çevirir.
- **Baskı.** Birincil renk için otomatik mürekkebi koru veya bir CMYK karışımı ya da spot mürekkep belirle.

Bir bölüme bağlantı vermek için anahtarını `#/start?area=color&focus=` adresine ekle: `generate`, `curves`, `contrast`, `print` veya `chart`.
:::

### Palet ve her renk örneği

Adını, rengini, rolünü veya baskı mürekkeplerini değiştirmek için bir renk örneğine tıkla. **Renk tablosu** paleti bir çember üzerinde gösterir. Bir rengi değiştirmek için noktasını sürükle. Yeni renk eklemek için boş alana tıkla.

![Paletteki her renk için bir nokta bulunan renk çemberi, yanda griler](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor%26focus%3Dgenerate%26seed%3D%2523e0452b&width=1440&height=900&dpi=192&waitMs=2400&css=.start-head%2C.be-pal%2C.be-gradients%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-be-add-ramp%3D%22primary%22%5D%3Bwait%3A1200%3Bclick%3A%5Bdata-be-chart%5D%20summary%3Bwait%3A900&cropSelector=.be-pal-wheel&walker=1&format=svg&dark=1&filename=bs-colour-wheel)

::: details Renk örneği ayarları ve baskı mürekkepleri
- **Renk.** OKLCH kaydırıcılarını, **Hex**, **HSL**, **RGB** veya **CMYK** alanlarını kullan. Buradaki CMYK yalnızca ekran rengine dönüştürür.
- **Şu şekilde depolanır** rengin nasıl kaydedildiğini belirler: **LCH** (geniş gamlı renkleri de kapsayan varsayılan), Hex, RGB veya HSL.
- **Şu şekilde kullan** renk örneğine bir rol verir. Rolü kaldırmak için role yeniden bas.
- **Baskı ikameleri** kesin **CMYK** değerleri veya bir **Spot renk** belirler. Spot rengin `PANTONE 186 C` gibi bir **Ad**'ı, isteğe bağlı bir **Kitap** alanı (renk kataloğu) ve bir **Yüzey işlemi** vardır: yaldız, kabartma, batık kabartma, kısmi lak, soft touch, kalıp kesim, kırım veya perforaj. CMYK PDF ve TIFF dışa aktarımları bunları kullanır. Bkz. [Renk profilleri](/info/exporting.html#colour-profiles) ve [Spot mürekkepleri CMYK olarak basma](/info/exporting.html#spot-inks-as-process).
- **Diğer uzaylarda** bir renk uzayı için ayrı bir değer belirler. Dışa aktarmada hesaplanan değerin yerine seninki geçer.
- Renk tablosundaki **Gamut**, ekranda gösterilebilen aralığın nerede bittiğini gösterir.
- **Silme.** Eklediğin bir renk silinir. Üretilmiş bir ton veya rolü olan bir renk yalnızca gizlenir, böylece rengi kullanan araçlar çalışmaya devam eder.
:::

::: details Çok sayıda renk örneğiyle çalışma
- **Fareyle seçme.** **Seç**'e bas veya boş alanda bir dikdörtgen çiz. Shift ile tıklamak bir aralık alır. Cmd veya Ctrl ile tıklamak birini ekler veya çıkarır.
- **Dokunarak seçme.** Bir örneği basılı tut, sonra diğerlerine dokun.
- **Klavyeyle seçme.** Ok tuşları gezinir, Shift ve ok seçimi genişletir, Boşluk açıp kapatır, Delete siler, Escape seçimi temizler. Cmd-A veya Ctrl-A bütün renklerini seçer.
- **Sıralama.** Tutamacı sürükle ya da tutamaca odaklan, Boşluk tuşuna bas, ok tuşlarını kullan ve yeniden Boşluk tuşuna bas. Escape iptal eder.
- **Tek bir değeri değiştirme.** `l`, `c` veya `h` tuşuna bas, sonra ok tuşlarını kullan.

Seçim çubuğunda **Taşı**, **Bir rol ver**, **İndir**, **Çoğalt**, **Değerleri kopyala** ve **Sil** bulunur. Tek bir Cmd-Z veya Ctrl-Z toplu işlemi geri alır.
:::

::: details Gradyanlar
**Gradyanlar** paletten gradyan yapar. Her birinin 2 ile 8 arası durağı ve bir açısı vardır. Durak bir renk örneğini kullanır, böylece örnek değişince gradyan da değişir. Renkler OKLCH içinde karışır.
:::

Paleti; tasarım belirteci, CSS, SCSS, GIMP veya Adobe Swatch Exchange olarak paletin üstünden indir. Formatları [Paletini ve yazı tiplerini her yere götür](/info/using.html#take-your-palette-and-fonts-anywhere) karşılaştırır.

<!--i:eti-type-->
## Tipografi

1. **Birincil için seç**'e bas. Birincil; gövde metninin, düğmelerin ve araçların yazı tipidir.
2. Bir Google Fonts adı yazıp **Önizleme**'ye bas ya da kendi TTF, OTF veya WOFF dosyanı bırak.
3. **Bu yüzü kullan**'a bas.

Başlıklar, kod ve italik, sen her biri için bir yazı tipi seçene kadar birincil yazı tipini kullanır.

![Tür odasındaki dört yazı tipi kartı: birincil, başlıklar, kod ve italik; her birinde örnek bir satır](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtype&system=new-design-system&width=1440&height=1000&dpi=192&waitMs=2600&drive=click%3A%5Bdata-be-typemore-toggle%5D%3Bwait%3A600&cropSelector=.be-typecard-grid&walker=1&format=svg&dark=1&filename=bs-type-specimen)

Lolly, Google'a ilk istekten önce sorar. Google yazı tipinin adını ve IP adresini alır. Yazı tipi bundan sonra bu cihazda kalır ve çevrimdışı çalışır.

::: details Bu cihazdaki yazı tipleri
**Yazı tipleri** paneli her yazı tipini ve rollerini listeler. Seninkiler en başta, **Tasarım sisteminde** altındadır ve silebilirsin. Başlangıç yazı tipleri katlanmış bir satırdadır. **Bir yüz ekle** yeni bir yazı tipi yükler.

**Google'dan getir** yanıtını hatırlar. **İptal** Google'a hiçbir şey göndermez. Google'dan gelen yazı tipleri açık lisanslıdır: OFL, Apache veya UFL. Eklediğin yazı tipleri tasarım sistemi dosyasına da girer.
:::

<!--i:eti-upload-->
## Bir markayı içeri al

**Şuradan ekle…**'ye bas, elindekini seç ve bir şey uygulamadan önce sonucu gözden geçir.

| Seçenek | Ne elde edersin |
|---|---|
| **Lolly paketi veya tasarım dosyası** | Belirteçler, renkler ve bir Lolly paketinden yazı tipleri ile logolar |
| **PDF** | Sunum veya kılavuz dosyasından logolar, renkler ve yazı tipleri |
| **Logo veya ekran görüntüsü** | Önerilen bir palet |
| **Kaydedilmiş web sayfası** | HTML ve CSS'ten renkler ve yazı tipi adları |
| **Yazı tipi dosyası** | **Tür** odasına yüklenen yazı tipi |
| **Web sitesi** | Uygulamada veya tarayıcı uzantısıyla, tek bir sayfadan renkler, yazı tipleri ve logolar |
| **Organisation library** | Bağlı bir kitaplıktan logolar, PDF'ler ve yazı tipleri |

İçe aktarılan öğeler, sen ekleyene kadar **Tepsi**'de bekler. Tanımadığın birinden gelen belirteç dosyasını uygulamadan önce oku, çünkü Lolly'nin gizli talimat denetimi bazı ifadeleri kaçırabilir.

::: details Dosya türleri ve sınırlar
- **Lolly paketi** (`.lolly` veya 1.0.7'den önceki web sürümlerinden `.zip`). Tek adımda yüklenir.
- **Tasarım belirteçleri** (`.json`). W3C DTCG veya Tokens Studio ya da belirteç setlerinden oluşan bir zip.
- **Penpot** (`.penpot`). Tasarım belirteçlerini getirir.
- **SVG.** Renkleri arasından seç. İlki birincil rengin olur.
- **Palet** (`.gpl` veya `.ase`). GIMP ve Adobe Swatch Exchange renkleri.
- **`DESIGN.md`.** Belirteçlerini getirir. Metnini taslak bir marka becerisi olarak tutabilirsin. **Beceriler**'de **Bu beceriyi tut**'a bastıktan sonra ajanlar ve marka sayfaları beceriyi görür; beceri kurum içinde kalır.
- **Marka sayfası klasörü.** Her dosya klasörün `brand.json` dosyasıyla eşleşmelidir, yoksa Lolly klasörü reddeder. Yalnızca belirteçler eklenir. Lolly bir adresten marka sayfası getirmez.
- **PDF.** Lolly ilk 30 sayfadan logoları ve renkleri okur. Metin olarak basılmış renk değerleri okunmaz. [Onları Renkler'e yaz](/info/onboard-a-brand.html#colours).
- **Kaydedilmiş web sayfası.** CSS dosyalarıyla birlikte tek bir HTML dosyası; en fazla 20 dosya ve 2 MB. Bağlantılı dosyalar getirilmez ve betikler çalışmaz.
- **Web sitesi.** Yalnızca Lolly'nin sayfa okuyabildiği yerde görünür: uygulamada veya uzantısı olan bir tarayıcıda; uzantı sayfayı senin oturumunla açar. **Sayfayı oku**'ya basana kadar hiçbir şey okunmaz.

Okurdan talimatları yok saymasını isteyen, izin iddia eden veya kod çalıştırmayı isteyen bir belirteç açıklaması dışarıda bırakılır ve içe aktarma metnin nerede olduğunu gösterir. Denetim satır satır okur, bu yüzden başka ifadeler geçebilir.
:::

::: details Kendi renk sözcükleri olan bir dosya
Bazı belirteç dosyalarının ve `DESIGN.md` dosyalarının renkler için main veya accent gibi kendi sözcükleri vardır. Lolly her sözcüğü rengi ve önerilen bir kullanımla listeler. Sözcüğü yeniden adlandır, kullanımını değiştir veya adı olan düz bir renk olarak kalması için işaretini kaldır. Öneriler kısa bir sözcük listesinden gelir, yapay zekâ modeli kullanılmaz.

**Bu rollerle yükle** rolleri ekler. **Rolsüz yükle** dosyayı yazıldığı gibi yükler. Rolleri zaten olan bir dosya değişmeden yüklenir.

Terminalde önerileri kaydet, JSON dosyasındaki `result.mapping` bölümünü düzenle, sonra içe aktar:

```bash
lolly system import harbour-tokens.json --dry-run --json > harbour-map.json
lolly system import harbour-tokens.json --map=harbour-map.json
```

`--map=suggested` bütün önerileri kabul eder.
:::

::: details Bir referansı incele
Bir logo, ekran görüntüsü, web sitesi veya kaydedilmiş sayfa **Bu renkleri dene** ekranını açar; burada bir örnek ve değiştirebileceğin bir **Ana renk** bulunur. **Önerilen ayarları uygula** etkin belirteç ayarlarının yerine önerilen paleti koyar. Yazı tiplerin ve kitaplık dosyaların kalır. **Marka ayarlarını geri yükle** eski ayarları geri getirir.

**Palet, kaynak ayrıntıları ve tekil seçimler** Lolly'nin ne bulduğunu gösterir. Yazı tipi adları birer öneridir. Yazı tipini **Tür** odasında yükle. Bir web sayfası kodundaki stilleri verir, tarayıcı uzantısı ise sayfadaki stilleri ölçebilir.

**Tasarım bağlamını indir** bulguları, verdiğin HTML veya CSS'in SHA-256 değeriyle birlikte bir JSON raporu olarak kaydeder. Raporda sayfa metni yoktur ve rapor imzalı bir Content Credential değildir.
:::

### Bir görünüm bul ve karşılaştır

**Bir görünüm bul** bölümünde kayıtlı tasarım sistemlerin ve birkaç Lolly örneği var. Önizlemek için bir görünüme tıkla, sonra **Bu görünümü kullan**'a bas.

![Yan yana iki görünüm: Sunroom ve Orchard](/t/url-shot?url=%2F%23%2Fstart&width=1280&height=900&dpi=96&waitMs=3000&format=svg&filename=brand-compare-looks&try=1&drive=click%3A%5Bdata-start-make%5D%3Bwait%3A300%3Bclick%3A.ds-bar-menu%20.profile-menu-item%3Bwait%3A700%3Bclick%3A%5Bdata-looks-compare-toggle%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Asunroom%22%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Aorchard%22%5D%3Bclick%3A%5Bdata-looks-review%5D%3Bwait%3A500&cropSelector=.ds-looks-comparison&waitSelector=%5Bdata-start-make%5D&walker=1&rasterDpi=96)

Kayıtlı bir sistem etkin sistem olur. Bir örnek ise renklerinin ve stil ayarlarının yerine geçer. Logoların ve yazı tiplerin kalır, **Marka ayarlarını geri yükle** eski görünümü geri getirir.

::: details Görünümleri ara ve karşılaştır
Ada, renk etiketine veya yazı tipine göre ara. **Mevcut palete en yakın** renge göre sıralar. **Görünümleri karşılaştır** ikisini yan yana gösterir. Kayıtlı bir sisteme **Etiketleri ara** alanını **Detaylar ve tasarım bağlamı** altında ekle.
:::

<!--i:eti-package-->
## Tasarım sistemini sakla ve taşı

### Bir markayı cihazlar arasında taşı

**Dışa aktar**; renklerini, yazı tiplerini, logolarını ve ayarlarını içeren tek bir `LollyBrand-….lolly` dosyası kaydeder. Diğer cihazda dosyayı Design System Setup'a bırak veya **Şuradan ekle…**'yi kullan. Hesap gerekmez. Markanı başka bir kuruluşa göndermek için [İş ortaklarıyla çalışma](/info/partners.html) sayfasına bak.

### Önceki ayarları geri yükle

**Daha fazla**'ya bas, **Marka ayarlarını geri yükle**'yi seç, bir tarih belirle ve **Geri yükle**'ye bas. Lolly bu cihazda son 20 kontrol noktasını tutar ve önce şimdiki ayarlarını kaydeder. Yazı tipi ve görsel dosyaları değişmez.

### Bir marka sayfası yayımla

Sırayla **Daha fazla**, **Sürümler ve yayınlama** ve **Bir marka sayfası yayımla**'ya bas. İnsanlar için basın kiti, ajanlar için dosyalar içeren bir klasör alırsın. Nelerin herkese açıldığını ve klasörü nasıl barındıracağını [Marka sayfaları](/info/brand-page.html) gösterir.

::: details Belirteçler, Linux yazı tipleri ve kaydedilmemiş değişiklikler
- **Daha fazla** içindeki **Tokenlar (.json)** tasarım belirteçlerini yazı tipleri ve logolar olmadan kaydeder.
- **Daha fazla** içindeki **Linux için yazı tipleri (.rpm)** eklediğin yazı tiplerinden kurulabilir bir paket yapar. Lolly, yüklediğin bir yazı tipini yeniden dağıtabileceğini onaylamanı ister.
- Çubukta **Kaydediliyor…** yazarken yapılan bir düzenleme sayfa yenilense de kaybolmaz. Bir kart, kaydı tamamlanmayan değişiklikleri geri yüklemeyi önerir.
- Komut satırından marka eklemek için [`ingest:brand`](/info/configuration.html#brand-packs) kullan.
:::

::: details Sürümler
Sürüm, tasarım sisteminin bu cihazdaki kalıcı ve adlandırılmış bir kopyasıdır. Sürümü kullanan (`designv`) bir araç veya bağlantı hep aynı şeyi çizer. Bir sürümü silemez veya yayımlamayı geri alamazsın.

- **Yalnızca yayınla** bir sürüm saklar. Araçlar son düzenlemelerini izlemeye devam eder.
- **Yayınla ve etkinleştir** araçların ve uygulamanın o sürümü kullanmasını sağlar.
- **Yeniden en yeniyi takip et** araçları son düzenlemelerine döndürür.
- **Bu sürümdeki en sonu geri yükle** şimdiki ayarlarını bir sürümle aynı yapar. **Geri al** değişikliği geri çevirir.

Yayımlamadan önce Lolly en başta kaldırılan belirteçleri listeler, çünkü birini kullanan bir araç o değeri kaybeder. İlk sürümünden sonra listeyi `#/start?area=versions` adresinde aç.
:::

::: details Bir ajan bağla
**Sürümler ve yayınlama** altındaki **Bir aracı bağla**, her seçenek için yapıştırılacak bir metin içerir:

- **Bir projedeki AGENTS.md.** Ajan adlarını ve kurallarını okur. Bu seçenek hiçbir şey çizmez ve sunucu gerektirmez.
- **Lolly'nin herkese açık sunucusu.** Hangi sistem açık olursa olsun ajan Lolly Demo ile çizer. Anahtar yoktur ve sunucunun günlük bir bütçesi vardır.
- **Senin örneğin.** Ajan, örnekteki tasarım sistemleriyle çizer. Sunucu hizmet belirtecini bir ortam değişkeninden okur. Panel asla belirteç göstermez.
:::

::: details Tasarım bağlamını uygulamanın dışında kullan
**Tasarım bağlamını indir**; belirteçleri, çözümlenmiş renkleri, yazı tipi adlarını, varlık kimliklerini, kaynak kayıtlarını ve kuralları tek bir dosyaya kaydeder. Dosyada yazı tipi yoktur ve dosya sahipliği kanıtlamaz.

- `lolly system import` dosyayı terminalin tasarım sistemi yapar. Bkz. [Tasarım sistemini getir](/info/cli.html#bring-your-design-system).
- `lolly system check` Lolly Design girdilerini dosyayla karşılaştırır. Bkz. [Bir komut hangi tasarım sistemini kullanır](/info/cli-decks.html#which-design-system-a-command-uses).
- Bir MCP istemcisi aynı özeti `lolly://design-context` adresinden okur. Bkz. [MCP sunucusu](/info/mcp.html).
:::

<!--i:eti-grid-->
## Belirteçler, ses, yazım ve kurallar

### Belirteçler

**Token'lar** adı olan her değeri listeler: renkler, yazı tipleri, logolar, köşeler, aralıklar ve gölgeler. Araçlar bunları adlarıyla okur, bu yüzden buradaki tek bir değişiklik bütün araçları günceller.

::: details Token'lar'da neleri değiştirebilirsin
- **Şekil ve aralık** bölümünde **Yuvarlatılmış köşeler** (`shape.radius`) ve **Aralık ritmi** (`space.base`) var. Değişiklikler hemen kaydedilir ve geri alınabilir.
- **Renkler.** Lolly, araçların birlikte kullandığı çiftleri denetler ve **Zayıf karşıtlık** olanları işaretler. Metni kopyalamak için `{color.brand.spearmint}` gibi bir başvuruya bas.
- **Daha fazla token**; aralık, boyut, kontur kalınlığı, opaklık, dönüş, sayı ve gölgeleri [tasarım belirteci](/info/design-tokens.html) olarak ekler.
- **İndir**, **CSS'i kopyala** ve **Şuradan ekle…** odanın üstündedir.
- **Uygulama görünümü (gelişmiş)** Lolly'nin kendi ekranlarının kullandığı değerleri listeler.
- **Her belirteci incele (gelişmiş)** kayıtlı her değeri arar ve düzenler. Her değişikliği önce gözden geçirirsin.
:::

### Dosyalar

Markanın kullandığı görselleri, sesleri, videoları ve Lottie dosyalarını bırak. [Varlıklar](/info/using.html#assets-your-library)'da ve bütün varlık seçicilerinde görünür, bu cihazda kalırlar.

### Ses

**Sakin**, **Sabit** ve **Parlak**'ı dinle, birinde **Seç**'e bas, sonra **Sesi kaydet**'e bas. **Karışık** her kullanıma kendi sesini verir.

::: details Kullanımlar, sesler ve müzik projeleri
- **Kullanımlar.** Kullanım, sesin çaldığı yerdir. İlk üçü **Açıkla**, **Göster** ve **Oynat**'tır. **Kullanım ekle** yeni bir tane yapar. **Ana yap** varsayılanı belirler.
- **Müzik veya Anlatımla** bir kullanımı seslendirmesiz veya seslendirmeli çalar.
- **Başka bir melodi** aynı ayarlarla yeni bir melodi yapar.
- **Müzik üretecinde düzenle** [üreteci](/info/music-generator.html) açar. **Bu kullanıma kaydet** ayarları geri getirir. Önce başka bir sekmede kaydedilmişse o sürüm kalır, senin düzenlemen dışarıda bırakılır.
- **Ses**; konuşma sesini, hızını ve altındaki müziğin düzeyini belirler. **Sesi müzikle birlikte dinle** ikisini birlikte çalar. **Daha fazla** içinde telaffuz notları ve konuşma sırasında müziğin ne kadar kısılacağı var.
- **Notlar ve imza** içinde ayrı bir ses dosyası olarak sabit bir açılış veya kapanış bulunur. Dosyayı sekansına kendin yerleştir, çünkü üretilen müzik imzayı asla içermez.
- **Ayrıntılar** sesin karakterini gösterir. **Dinleme incelemesi kaydet** bu sürüm için bir ad, tarih ve notlar kaydeder. Herhangi bir değişiklik sesi yeniden taslak yapar. İnceleme, sonradan yapılan melodileri kapsamaz.
- **Müzik projesi oluştur** bir kullanımdan proje başlatır. **Yeni melodi** sesi korur. Ayarları değiştirdikten sonra kaydetmeden veya indirmeden önce **Sesi geri koy** ya da **Kendi melodim olarak tut** seçeneğini seç.
- **Paylaşım.** Paylaşım bağlantısında yalnızca müzik ayarları var. Notlar projede kalır. Aynı sese sonradan ihtiyacın olacaksa render edilmiş bir kaydı sakla.
:::

### Yazım

Kaçınılacak sözcükleri ve yerlerine kullanılacakları, büyük harfleri sabit olan adları, en uzun cümle sınırını ve birkaç örneği listele. Biri bir aracı doldururken Lolly girdinin altında öneri gösterir. Öneriler dışa aktarmayı asla durdurmaz.

::: details Yazım seçenekleri
Bir sözcüğün yerine geçecek bir şey yoksa **Kullan** alanını boş bırak. Kaçınılacak birkaç sözcüğü virgülle ayır. **Neden** bir not ekler. Batch'te aynı öneriler **Exceptions** içinde uyarı olarak görünür. Bakabileceğin bir yazım örneği Lolly Demo'da var.

`lolly system voice` [terminalde metin denetler](/info/brand-skills.html#check-text-against-the-voice). Dosya formatı [Tasarım belirteçleri](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses) sayfasında.
:::

### Kurallar

**Kural ekle**'ye bas; renk, yazı tipi, sabit görsel veya metin uzunluğu seç ve kuralı **Gerekli** ya da **Advisory** (tavsiye) olarak işaretle. **Örnekleri oluştur ve denetle** kurallarını bir afişte, iki slaytta ve bir grafikte dener.

::: details Kurallar nasıl denetlenir
- **Buraya eklediğin kurallar** yeniden kullanılabilir afişi sınırlar ve örnek görselleri denetler. Başka hiçbir aracı değiştirmezler. **Onayla ve kaydet** kendi onayını bu cihaza kaydeder.
- Renk eşleşmeleri, yazı kalınlığı, hizalama veya her zemin için bir logo gibi **belirteç dosyasındaki kurallar** **Design'da denetlendi** olarak görünür. Lolly Design bunları [Dışa aktarmadan önce](/info/design.html#before-you-export) kartında, `lolly check` ise kaydedilmiş bir belgede denetler. **Denetlenmedi**, bu sürümün denetleyemediği bir kuralı işaretler.
- **Kinds of communication** belirteç dosyasındaki iletişim türlerini, görünmesi zorunlu bir satır gibi kendi kurallarıyla listeler. Bkz. [Tek marka, farklı iletişim türleri](/info/kinds-of-communication.html).
- **Örnekler.** **Kendi metnini dene** sözcükleri değiştirir. **Denetimlere ve kaynaklara bak** ve **Denetim raporunu indir** neyin ölçüldüğünü gösterir. **Yeniden kullanılabilir afiş yap** yerleşimi sabit bir `.lolly` kaydeder. Denetlemek hiçbir şey yayımlamaz.
- **Lolly Demo**'nun dört kuralı var. Tamamı büyük harfli başlık kullanmamak zorunludur. Sola hizalı gövde metni, açık ve koyu zeminlere uygun logolar ve kesikli çizgilerin yalnızca bırakma alanlarında kullanılması tavsiyedir.
:::

### Beceriler

[Marka becerileri](/info/brand-skills.html), markanın insanlar ve yapay zekâ ajanları için yazılı standartlarıdır. Okumak için bir beceri seç, sonra **Beceriyi indir (.zip)** veya **Tek dosya olarak kopyala**'ya bas.

::: details Durum, kapsam ve temel beceri
Her becerinin bir durumu (**Taslak** veya **Onaylandı**), herkese açık veya kurum içi ayarı ve bir revizyonu vardır. **Kapsam** beceriyi belirteçlerinle karşılaştırır: Lolly'nin neleri denetlediğini, nelerin çeliştiğini, nelerin uyuştuğunu ve nelerin yalnızca yol gösterme olduğunu gösterir. Becerisi olmayan bir tasarım sisteminde, Lolly'nin belirteçlerden ve kurallardan yazdığı temel bir beceri bulunur. Becerileri burada okur, kendi dosyalarında düzenlersin.
:::

::: details Odaların bağlantıları
`#/start?area=` adresine bir anahtar ekle, örneğin `#/start?area=color`.

- Pano: `overview`
- Renkler: `color`
- Tür: `type`
- Logolar: `logos`
- Belirteçler: `tokens`
- Dosyalar: `catalogue`
- Ses: `sound`
- Yazım: `voice`
- Kurallar: `usage`
- Beceriler: `skills`

Anahtarlar kalıcıdır; bilinmeyen bir anahtar Pano'yu açar. `#/start?source=`, **Şuradan ekle…** içinde tek bir kaynağı açar: `file`, `pdf`, `image`, `font`, `url` veya `page`.
:::

::: details Pano, çubuk ve başlangıç öğeleri
- **Pano**; renk, yazı tipi, logo, belirteç ve dosya sayılarını, her birinin odasına bağlantıyla gösterir.
- **Ad.** Adı çubukta düzenle. Enter kaydeder, Escape iptal eder. Bu ad, dışa aktarılan dosyanın da adıdır.
- **Sana özel yap**, uygulamayla gelen bir tasarım sistemini kullanırken çubukta görünür. Menüsünde **Bir görünüm bul**, **Şuradan ekle…** ve **Bir renk seç** var.
- **Başlangıç**, uygulamayla gelen ve kimsenin seçmediği bir değeri işaretler. Başlangıç değerleri senin renklerinden sayılmaz.
- **Klavye.** Tab odalara bir kez ulaşır. Ok tuşları, Home ve End aralarında gezinir.
- **Telefon.** Odalar ekranın altındadır, **Şuradan ekle…** ise **Daha fazla** içindedir.
:::

<!--i:eti-layers-->
## Tasarım sistemlerini yönet

Tasarım sistemi değiştirmek, eklemek veya kaldırmak için **Ayarlar → Tercihler → Tasarım sistemleri** bölümünü aç. Bir cihazda aynı anda tek bir tasarım sistemi etkindir.

| Tasarım sistemi | Ne yapabilirsin |
|---|---|
| Kendi sistemin | Her şeyi değiştir. |
| Lolly Demo gibi hazır gelen | Bir kopyasını düzenle. Orijinali listede kalır. |
| Bir örnek veya uygulama tarafından **Yönetiliyor** | Kullan ve indir. Değişiklik yapmak için **Düzenlenebilir bir kopya yap**'a bas. |

::: details Kopyalar, sıfırlama ve bir sistemin kaynağı
- **Kopya**, orijinalin adını "copy" ekiyle taşır. **Özgün hâle döndür** kopyadaki değişiklikleri siler ve seni orijinale döndürür. Değişiklikleri korumak için önce kopyayı dışa aktar. Kaydedilmiş işler ve yüklemeler kalır.
- **Boş başlangıç sisteminin** kopyası yoktur. İlk değişikliğin kendi tasarım sistemini başlatır ve Lolly bir ad sorar.
- **Katalog kaynağı** sistemi kimin sağladığını, belirteç varlığını ve sürümünü veya sağlama değerini gösterir. Etikette **Bu uygulamayla geldi** veya **Bu örnekten** yazar.
- **Tek bir sabit markası olan bir derleme**, okuyabileceğin belirteçler ve kurallarla **Bu marka ayarlı** ekranında açılır.
- Kendi sisteminin nelerin yerine geçtiğini [Lolly Demo kullanımda](/info/lolly-demo-in-use.html#switch-to-your-own) gösterir.
:::

::: details Tasarım sistemini kaldırma
Sistemin menüsünden **Kaldır**'ı seç. İletişim kutusu sırada hangi sistemin etkin olacağını gösterir. Kaydedilmiş işler, yüklemeler ve başka bir sistemin kullandığı dosyalar kalır.

Hazır gelen bir sistemi kaldırmak onu yalnızca gizler. **Bring back** onu yeniden gösterir. Kopyayı kaldırmak orijinali kaldırmaz. Bir örnekten gelen sistemi kaldırmak yalnızca o kopyanın bağlantısını sonlandırır.
:::

::: details Sunucudan gelen bir tasarım sistemini değiştirme
Sunucudaki sistemi bir yönetici değiştirir. Lolly Work rolünde `brand.edit` varsa yönetilen bir sistem o örnek **için düzenle** seçeneğini de sunar; **Sürümler** içindeki **Gönderilecek kişi** değişiklikleri geri gönderir. Renkler, renk varyantları, renk rolleri ve marka sayfası adresi gönderilir. Adımlar [Bu örneği stüdyodan düzenle](/info/work-design-system-administration.html#edit-this-instance-from-the-studio) sayfasında.

İşletmeciler [Katalogdaki bir tasarım sistemini kaldırma](/info/configuration.html#removing-a-catalogue-design-system) ile [Hazır gelen ve yerel tasarım sistemleri](/info/configuration.html#supplied-and-local-design-systems) sayfalarını okuyabilir.
:::

<!--i:eti-map-pin-->
## Sırada nereye gitmeli

- [Renk varyantları](/info/colourways.html): tek bir tasarım sisteminde birkaç ana renk.
- [Marka mimarileri](/info/brand-architectures.html): bölümler, ürünler ve müşteriler.
- [Marka sayfaları](/info/brand-page.html): tek bir adreste basın kiti.
- [Tasarım belirteçleri](/info/design-tokens.html): dosya formatı.
