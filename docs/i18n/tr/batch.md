# Lolly Batch ve Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch**, her şehir için bir afiş gibi, tek bir tasarımın birçok sürümünü yapar. **Lolly Multi-edit**, yeni bir tarih gibi tek bir değişikliği birkaç kayıtlı tasarımda birden yapar.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Tek bir tasarımın birçok sürümünü oluştur

::: steps
- <!--i:eti-image--> **Bir tasarım seç.** Bir aracın dışa aktarma panelinde **Make many versions**'a bas veya [Lolly Batch](/#/batch)'i açıp bir şablon seç.
- <!--i:eti-table--> **Satırları doldur.** Yaz, bir e-tablodan hücre yapıştır veya **CSV'yi içe aktar**'a bas.
- <!--i:eti-eye--> **Bir satıra bak.** Şablonunun yanındaki göze bas.
- <!--i:eti-download--> **Oluştur'a bas.** Bütün satırlar tek bir `.zip` içinde iner.
:::

![Dört sertifikalı bir Batch tablosu, her satırda bir ad](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

Farklı kanal, boyut ve dillerdeki bir kampanya için [Content Matrix ve Campaign Factory](/info/content-factory.html)'yi kullan.

::: details Satırları Excel, Google Sheets veya Airtable'dan doldur
- Bir hücre bloğunu **yapıştır** veya `.csv` ya da `.xlsx` dosyası içe aktar. İçe aktarma satır ekler veya toplu işin yerine geçer.
- Google Sheets, Airtable veya bir çalışma kitabı için **Diğer eylemler**, ardından **Connect sheet** ile **bir tablo bağla**.
- Izgaranın altındaki **Sütunlar** daha fazla girdi gösterir. Bir sütunun **Dolgu** düğmesi bütün sütunu doldurur, oradaki **Tasarım belirteci** ise bir rengi veya boyutu bir belirtece bağlar ([Birçok belgeyi aynı anda bağla](/info/token-workflows.html#link-many-documents-at-once)).
- Dışa aktarma ayarı olan bir hücreye yapıştırırsan Lolly her sütunun hangi girdiyi dolduracağını sorar.
:::

::: details Dosya adlarını, formatları ve boyutları belirle
**Oluştur**'un yanındaki **Dışa aktarma ayarları**'nda ZIP dosyasının adı, varsayılan format, birimler ve DPI bulunur. Satırları buradan CSV olarak dışa aktarabilir veya bir baskı sayfasına da gönderebilirsin.

Her satıra kendi genişliğini, yüksekliğini, birimini ve DPI değerini vermek için **Sütunlar**'ı aç. Kendi formatı, boyutu veya dosya adı olan bir satır varsayılanları kullanmaz.
:::

::: details Satır ve hücre seçme
- **Satırlar.** Bir satırı işaretle veya bir aralık için ikinci bir kutuya Shift ile tıkla. En üstteki kutu sayfayı seçer, **N satırın hepsini seç** diğer sayfaları da ekler. Sonra **Apply to selected**, **Girdiyi düzenle**, **Çoğalt**, **Kaldır**, **Seçili CSV'yi dışa aktar** veya **Seçili satırları yazdır** seçeneğini kullan. **Kaldırmayı geri al** son satırları geri getirir.
- **Hücreler.** Sürükle, Shift ile tıkla veya Shift+Ok tuşlarını kullan. **Hücreleri kopyala** (Ctrl+C veya Command+C) onları bir e-tablo için kopyalar. Yapıştırılan tek bir değer seçili bütün hücreleri doldurur.
- **Tuşlar.** Enter bir hücreyi düzenler. Shift+Boşluk satırını seçer. Ctrl+A veya Command+A bütün sayfalardaki bütün hücreleri, bir kutunun içindeyken bütün satırları seçer. Escape seçimi temizler.
:::

::: details Toplu işi kaydet veya bir klasörü satırlar olarak aç
**Oturumlar**, ızgaranın bütün satırlarını Projeler'e tek bir toplu iş olarak kaydeder. Aynı menüdeki **Folders…**, bir Projeler klasörünü her kayıtlı iş için bir satırla açar.
:::

::: details Aynı ayarları yeniden kullan
İndirmeden sonra dışa aktarma panelindeki **Make another** iki seçenek sunar. **Same settings with a different file** çıktı ayarlarını korur. **A different use for this piece** tasarımı, boyutunu veya formatını değiştirmen için Batch'te açar.

Batch'te bir ayar grubunu kaydetmek için satırları seç ve **Diğer eylemler → Saved setups**'ı aç ya da **Alt+Shift+R** tuşlarına bas. Bu kayıtta şablon sürümü, format, boyut, birim, DPI ve işaretlediğin ayarlar bulunur, içerik bulunmaz. **Pin** en fazla on kaydı, en son kullandığın on kaydın yanında tutar.

**Apply to selected**, render etmeden önce dosya adlarını, boyutları ve örnekleri gösterir. Bir satır başarısız olursa **Yeniden dene** orijinali tekrar render eder. Düzeltilmiş hâlini kullanmak için satırı düzenle ve **Review corrected row**'u seç.
:::

::: details Batch mi, klasörü oluşturmak mı
Kayıtlı işleri ızgara olmadan yeniden render etmek için onları Projeler'de seçip **Seçimi oluştur**'a bas veya **Klasörü oluştur**'u kullan ([Kaydettiğin bir şeyi bul](/info/find-your-work.html#find-something-you-saved)).
:::

### Bir kayıttan başla

Bir konuşmayı veya röportajı alıntı kartlarına ve audiogramlara dönüştür.

1. **Diğer eylemler**, ardından **Start from a recording** seçeneğini seç ve bir ses veya video dosyası belirle.
2. Her bölümü **Oynat** ile dinle ve tutacaklarını işaretle.
3. **Quotes**, **Audiograms** veya ikisini birden seç, sonra **Ekle**'ye bas. Her bölüm bir satır olur.

Adları ve sayıları kontrol et, çünkü konuşma tanıma bunları yanlış duyabilir.

::: details Dosya boyutu, konuşma modeli ve Content Credentials
Lolly bölümleri cihazında bulur. İlk çalıştırmada konuşma modeli iner. 250 MB'a kadar dosyalar çalışır. Bölümün üstündeki oklar, başlangıcını ve bitişini birer kelime kaydırır.

Quote satırında konuşmacının adı boş bırakılır, onu sen doldurursun. Audiogram satırında altyazılar vardır ve satır MP4 olarak render edilir; ses klibi varlıklarına kaydedilir.

**Content Credentials** işaretliyken her klip ve audiogram [hangi kayıttan geldiğini kaydeder](/info/exporting.html#content-credentials-c2pa). Terminalde [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording) komutunu kullan.
:::

### Satır başına colourway'ler ve temalar

CSV'nin `_themes` sütununda her satıra kendi renk varyantını ya da açık veya koyu görünümü ver. Örneğin `{"":"dark","colourway":"beach"}`. Izgarada bunun için henüz bir denetim yok. Kayıtlı bir işten gelen satır, işin kaydedildiği seçimleri korur.

::: details Boş hücreler, hatalar ve terminal
Boş bir hücre veya `{}` tasarım sisteminin varsayılanlarını kullanır. Lolly'nin okuyamadığı bir hücre sorun olarak listelenir ve satırı varsayılanları kullanır.

Terminalde `lolly batch rows.csv --document=card.json` aynı sütunu okur.

- `theme` sütunu `beach` veya `dark` gibi tek bir ad alır. Tasarım sisteminde olmayan bir ad, herhangi bir dosya yazılmadan önce toplu işi durdurur.
- `--theme=<name>` veya `--_themes=<json>` her satıra uygulanır. Önce satırın kendi hücresi kullanılır.
- `--export=<format>` veya `--format=<format>` her satırın formatını belirler. Önce satırın kendi `format` hücresi kullanılır.
- `--themes` toplu işle çalışmaz, çünkü her tema için bir dosya yazar.
:::

### Her satır için bir dil

Sertifika gibi kendi metinleri olan bir araçta `de`, `ja` veya `ar` gibi bir kod içeren `language` sütunu olabilir. O zaman metin ve tarih o dilde olur. Arapça ve Urduca sağdan sola okunur. Boş hücre uygulamanın dilini kullanır; çevirisi olmayan bir dil İngilizce basılır.

### Satırları çevir

1. Satırları işaretle ve **Translate**'e bas.
2. Dilleri seç. Her satır, her dil için bir kopya alır.
3. **Exceptions**'ı aç. Taslağı tabloda düzelt veya **Accept**'e bas.

Bilgisayardaki Chrome ve Edge taslakları cihazında yazar ve metnin hiçbir yere gönderilmez. Diğer tarayıcılarda kopyalar, bir kişinin çevirmesi için özgün metni korur.

::: details Neler çevrilir ve çevirmenle çalışma
Bir dili ilk kez kullandığında o dil tarayıcıya iner.

Bağlantılar, `{{placeholders}}`, bir satırın ad alanlarındaki adlar ve tasarım sisteminin **Writing** odasındaki adlar olduğu gibi kalır. Satır içindeki tablolar ve adlandırılmış alanı olmayan Design katmanları özgün metni korur.

**Exceptions**; kimsenin onaylamadığı taslakları, değişen sayıları, kesilen veya çok küçük kalan metinleri listeler. Başka bir şeyin üstüne binen metni bulmaz, bu yüzden önizlemeye de bak.

Çevirmenle çalışmak için yeniden **Translate**'e bas ve **Dışa aktar**'ı seç. Çevirmen CSV'nin çeviri sütununu doldurur, **İçe aktar** da metni eşleşen satırlara yerleştirir.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Birkaç kayıtlı tasarımı birlikte düzenle

1. **Projeler**'de iki ile sekiz arası kayıtlı tasarım seç ve **Birlikte düzenle**'ye bas. Batch'te satırları seç ve **Edit side by side**'a bas.
2. **Paylaşıldı** altındaki bir girdiyi değiştir. Bu girdiyi kullanan her tasarım değişir.
3. Tek bir tasarımı değiştirmek için kartına tıkla.
4. **Tümünü kaydet**'e ya da tek bir `.zip` için **Tümünü indir**'e bas.

Her kart kendi renk varyantını ve kendi açık veya koyu görünümünü korur.

::: details Ortak girdiler, tek tasarımlar ve klavye adımları
- **Paylaşıldı** bölümünde iki veya daha fazla tasarımın ortak girdileri bulunur. Aynı araçtan iki tasarım bütün girdileri paylaşır.
- Her tasarımın; diğer girdileri, formatı, boyutu ve **İndir** düğmesiyle kendi katlanır kartı vardır.
- Girdisine gitmek için tasarımdaki bir metne, fiyata veya logoya tıkla. **Alt+Click**, **Paylaşıldı** altındaki aynı girdiye gider.
- **Alt+ArrowUp** ve **Alt+ArrowDown**, önceki veya sonraki tasarımdaki aynı alana geçer.
- **Girdileri filtrele…** bütün kartları birden daraltır. **Paylaşıldı** altındaki **Girdi eylemleri**, bir tasarım belirtecini her tasarımda bağlar.
- **Sayfa**, birkaç sayfalı tasarımların sayfaları arasında gezinir. **Play / Pause** ve zaman çizelgesi bütün videoları birlikte oynatır.
:::

::: details Sınırlar
- Lolly Multi-edit en fazla sekiz tasarım açar. Daha fazlası için Projeler'de **Sayfa olarak düzenle**'yi seç; tasarımlar Batch'te satır olarak açılır.
- `#/multi` bağlantısı yalnızca kendi cihazında çalışır. Bağlantıyı paylaşamazsın.
- Klasörler Multi-edit'te açılmaz. Arama çubuğu Multi-edit'i kapsamaz.
:::

<!--i:eti-map-pin-->
## Sırada nereye gitmeli

- [Dosya dışa aktar](/info/exporting.html)
- [Şablonlar](/info/templates.html)
- [İşini bul ve kurtar](/info/find-your-work.html)
