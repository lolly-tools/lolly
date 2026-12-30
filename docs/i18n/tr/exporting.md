# Dosya dışa aktar

**Dışa aktar**'a bas, bir format seç ve **İndir**'e bas. Lolly dosyayı cihazında hazırlar.

![Beach renk varyantında bir Brisbane sokak haritası afişi, yanında açık dışa aktarma paneli: dosya adı, format, boyut ve renk varyantı kaydı](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Dört adımda dışa aktar

::: steps
- <!--i:eti-upload--> **Dışa aktar'a bas** Çift düğmenin sol yarısıdır; sağında **Kaydet** durur. Telefonda **Dışa aktar** düğmesidir.
- <!--i:eti-file--> **[Format seç](#pick-a-format)** Menü, dosya adının yanındadır.
- <!--i:eti-crop--> **[Boyutu belirle](#size-and-print-units)** Ekran için piksel, baskı için milimetre kullan.
- <!--i:eti-download--> **İndir'e bas** Sonra indirilenlerde [dosyayı bul](/info/find-your-work.html#find-a-file-you-downloaded).
:::

Bunlardan birini aç ve bir kopyasını dışa aktar.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Bir biçim seç

| Ne için | Seç |
|---|---|
| Ekran, mesaj veya slayt | **PNG** |
| Sayfa veya basacağın her şey | **PDF** |
| Her boyutta net kalması gereken logo | **SVG** |

::: figure exporting-format-chooser
Her kullanım için formatlar.
:::

::: details Bütün formatlar ve ne işe yaradıkları
- **PNG**, **JPG**: her uygulama için görsel. JPG dosyaları daha küçüktür, PNG'de kalite kaybı olmaz
- **WebP**, **AVIF**: web sitesi için daha küçük görsel
- **SVG**: her boyutta logo veya çizim. SVG'nin çizemediği bir efekt görsel olarak girer
- **EMF**: PowerPoint, Word veya Google Drawings için, metni düzenlenebilir çizim
- **EPS**, **EPS (CMYK)**: Illustrator veya matbaa için çizim
- **DXF**: lazer kesici, folyo kesici veya CNC makinesi için kesim çizgileri
- **PDF**: gerçek boyutunda basılan sayfa
- **Print PDF**, **Print TIFF**: matbaa için CMYK dosyalar
- **PowerPoint**, **Word**, **OpenDocument**: düzenlenebilir slaytlar ve belgeler
- **Penpot**, **InDesign IDML (static subset)**: Penpot veya InDesign'da açılacak yerleşim
- **MP4**, **WebM**: video
- **GIF**, **APNG**, **Animasyonlu WebP**: sessiz hareketli görsel
- **Animated SVG**: her boyutta döngüye giren hareketli çizim (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: Lottie araçları veya Premiere için Lolly Design zaman çizelgesi
- **MP3**, **WAV**, **M4A**, **Opus**: görselsiz ses
- **SRT**, **VTT**: video oynatıcı için altyazı
- **TTML**, **SCC**: [yayıncılık altyazıları](#broadcast-captions)
- **HTML**: e-posta, e-posta imzası, web sayfası veya tarayıcıda oynayan animasyon
- **MD**, **TXT**: düz metin
- **ICS**, **VCF**: takvim etkinliği veya kişi kartı
- **CSV**, **JSON**: yeniden kullanılacak veri
- **SCORM (LMS)**: [eğitim kursu](#scorm-course-packages)
- **ICO**: birkaç boyutta favicon veya uygulama simgesi
- **ZIP**: birkaç dosya bir arada, örneğin [görselleriyle bir e-posta](/info/create/email.html)

[Lolly'nin açabildiği ve üretebildiği bütün formatlar](/info/formats.html) sayfasında her biri için bir kart var.
:::

::: details Başka bir dilde metin
Tasarım sistemindeki bir yazı tipinde o harfler varsa SVG ve PDF onları anahat olarak çizer. Hiçbirinde yoksa Lolly bir [yedek yazı tipi](/info/fallback-fonts.html) kullanır ve dışa aktarma paneli hangisi olduğunu gösterir.

Hiçbir yazı tipinin karşılamadığı metin PDF, EPS veya WMF'te görsele dönüşür; o sözcükler seçilemez ve aranamaz. SVG'de sözcükler canlı metin kalır. Dışa aktarma paneli bu yazı sistemlerini listeler. Sözcükleri vektör metin olarak tutmak için o harfleri içeren bir yazı tipi ekle.
:::

::: details Tasarımın içindeki araç
Lolly Design'daki bir görsel kutusu, grafik gibi başka bir aracı gösterebilir. Grafik SVG ve PDF'te vektör kalır; PNG, JPG ve WebP'de piksele dönüşür. HTML, Markdown ve TXT dosyaları içteki aracı dışarıda bırakır.
:::

### Saydamlık

Dışa aktarma panelinde **Şeffaf arka plan** kutusunu işaretle. PNG, WebP, AVIF, SVG, APNG ve Animasyonlu WebP saydamlığı korur, GIF kenarı sert tutar. JPG ve PDF'te her zaman arka plan vardır.

<!--i:eti-crop-->
## Boyut ve baskı birimleri

Genişliği, yüksekliği ve birimi ayarla. `mm`, `cm`, `in`, `pt` veya `pc` seçtiğinde 300 ile başlayan **DPI** değerini de belirlersin. Bu bir A4 sayfası:

![210 x 297 mm olarak ayarlanmış boyut satırı; birim fiziksel olduğu için DPI alanı görünür](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Daha ayrıntılı bir görsel için genişliği ve yüksekliği büyüt veya DPI değerini artır.

::: details Her format baskı boyutuyla ne yapar
- **PDF:** tam o boyutta bir sayfa.
- **PNG, JPG, WebP ve TIFF:** belirlediğin DPI değerinde o boyutun pikselleri; çözünürlük dosyaya kaydedilir.
- **SVG:** piksel viewBox ile baskı birimi.

Boyut alanı olmayan bir araç kendi piksel boyutunda dışa aktarır.
:::

<!--i:eti-stamp-->
## Baskı

Ofis yazıcısı için **PDF** gerekir. Matbaa için CMYK olan **Print PDF** gerekir. Taşma payı, kesim işaretleri ve renk çubuğu eklemek için **Marks & bleed** kutusunu işaretle ve taşma payını milimetre olarak gir.

::: details Baskı profilleri, siyah mürekkep ve işaretler
**Profil** baskı standardını belirler. Varsayılan **Coated FOGRA39**'dur; FOGRA51, SWOP ve GRACoL aynı menüdedir. Tasarım sistemindeki bir rengin kendi mürekkep değerleri varsa o değerler korunur. Diğer renkler Lolly'nin FOGRA39 profiliyle veya **Embed** satırını seçtiğinde kendi profilinle dönüştürülür. FOGRA51, SWOP ve GRACoL standart bir dönüşüm kullanır.

Griler ve siyah yalnızca siyah plakada basılır, böylece küçük yazılar temiz çıkar. Siyah yazı alttaki rengin üstüne basılır, bu yüzden makinedeki küçük bir kayma beyaz kenar bırakmaz.

**Print TIFF**, TIFF isteyen bir matbaa için CMYK piksellerdir. Print TIFF ve **EPS (CMYK)** aynı baskı profilini kullanır.

**Damga ayrıntıları** kenar boşluğuna tarihi, aracı ve adını basar. Kenar yazı tipinde olmayan harflerle yazılmış bir ad, örneğin Arapça veya Çince, görsel olarak çizilir.
:::

::: details Çok sayfalı PDF'ler ve not çıktıları
Booklet ve benzeri araçlar; kapağı, içeriğin gerektirdiği kadar sayfası ve arka sayfası olan bir PDF'i A4, US Letter veya A5 boyutunda yapar. Bu dosyalar RGB'dir ve kesim ya da taşma işareti yoktur. Lolly Design'da her slayt için konuşmacı notlarıyla dikey bir sayfa almak üzere **Not çıktısı** kutusunu işaretle.
:::

::: details Spot mürekkepleri CMYK olarak basma
Tasarım sistemi bir renge Pantone veya HLC gibi bir spot mürekkep verebilir. **Print PDF** o rengi kendi plakasında basar. Lolly Demo'da Sugar, Daylight ve Void dışındaki bütün renklerin spot mürekkebi vardır.

Dört renkli bir dosya için **Profil** kartında **Spot mürekkepleri proses olarak bas** kutusunu işaretle. O zaman her spot mürekkep, tasarım sistemindeki CMYK değerleriyle camgöbeği, macenta, sarı ve siyah olarak basılır. CMYK değeri olmayan bir renk baskı profiliyle dönüştürülür. Kutu varsayılan olarak kapalıdır. Yalnızca **Print PDF** için ve yalnızca tasarım sisteminde spot mürekkep varsa görünür.

Yaldız, kabartma, kısmi lak veya kalıp kesim gibi bir yüzey işlemi, kutu işaretliyken de kendi plakasını korur.

**Print TIFF** ve **EPS (CMYK)** dosyalarında spot plaka yoktur, bu yüzden bütün mürekkepler CMYK olarak basılır. Yüzey işlemi bu dosyalarda siyah bir şekil olarak basılır ve **Dışa aktarmadan önce** kartı bir hata bildirir.

Bağlantıda `_spots=process`, komut satırında `--spots=process` kullan. [_spots hakkında daha fazlası](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details Çizimden yüzey işlemi
**Yüzey işlemi** kartı, **Print PDF**'e yaldız, spot UV, kabartma, batık kabartma veya soft touch için bir plaka ekler. İşlemi seç, sonra çizimin tamamını, açık alanlarını, koyu alanlarını veya tek bir rengi seç. **Eşik**, plakanın hangi açıklıkta başlayacağını 0 (siyah) ile 100 (beyaz) arasında belirler. Tek bir renk için daha yüksek bir eşik daha çok benzer rengi kapsar.

Çizim değişmeden basılır ve plaka üstüne basılır. Plakayı kullanamayan bir matbaacı yerinde düz siyah görür. Plaka taşma payına kadar uzanır ve çizimin saydam bölümlerini dışarıda bırakır. Çizimin hiçbir bölümü eşleşmezse dosyada yüzey işlemi plakası olmaz.

Kart **Yok** ile başlar. Tasarım sistemi de bir rengi yüzey işlemi olarak işaretleyebilir ve bir dosyada ikisi birden olabilir. Finish Preview aracı, baskıyı sipariş etmeden önce işlemi bir görselde gösterir.

Bağlantıda `_finish=foil:dark:50` kullan. Bütün seçenekler [Baskıya hazır çıktı](/info/url-export.html#print-ready-output) sayfasında.
:::

::: details Dışa aktarmadan önce ve sonra yapılan kontroller
**Dışa aktarmadan önce**, panelin altındaki bir karttır. Boyutu ve taşma payını, mürekkep yoğunluğunu, plaka ve sayfa sayısını gösterir. Dışa aktarmayı asla engellemez. Lolly Design bu kartı [kendi kontrolleriyle](/info/design.html#before-you-export) her zaman gösterir. Baskı kontrolleri için **Ayarlar → Ek seçenekler** bölümünde **Baskı öncesi kontrol** ayarını aç. Bu ayar varsayılan olarak kapalıdır ve bir Lolly Work dağıtımı onu üyeleri için açabilir.

**Dışa aktardıktan sonra** Lolly bitmiş dosyayı okur ve seçimlerinle karşılaştırır: format, boyut, süre, saydamlık, CMYK, HDR, Content Credentials ve parola. Panel her farkı listeler. Komut satırı listenin tamamını [`--export-report`](/info/cli-rendering.html) ile yazar.

`lolly preflight` terminalde [plakaları sayar ve bir baskı işini denetler](/info/cli-automation.html#preflight-an-export-lolly-preflight).
:::

::: details Komut satırından PDF erişilebilirlik denetimleri
PDF için `--export-report` 32 erişilebilirlik denetimini de listeler. Sonuç; geçti, kaldı, geçerli değil veya bir insan gerekiyor olabilir. Altı denetim her zaman bir insan ister: okuma sırası, renk karşıtlığı, yanıp sönme, betikler, süre sınırları ve yinelenen bağlantılar.

Liste, bir PDF'in PDF/UA'ya uyduğunu veya insanların onu yardımcı teknolojiyle kullanabileceğini göstermez. Dosyayı bir ekran okuyucuyla dene. Parola isteyen bir dosya denetlenmedi olarak listelenir. Sana gelen bir PDF'i denetlemek için dosyayı [Lolly Verify](/#/verify)'a bırak.
:::

::: details Ücret tablosundan maliyet
Maliyet kartı bir baskı işinin fiyatını **ücret tablosundan**, yani matbaandan gelen JSON fiyat listesinden hesaplayabilir. Uygulamada tablo yükleyen bir düğme yoktur. Tablo, dağıtımın kataloğundan veya kendi sunucusunu kuran birinin açtığı isteğe bağlı bir uzantıdan gelir. Ücret tablosu yoksa fiyat gösterilmez. Komut satırında `--rate-card=<file.json>` kullan.

Her satır, matbaanın ücretiyle Lolly'nin saydığı miktarın çarpımıdır, örneğin `4 plate × €35.00`. Toplam, ücretleri kimin verdiğini ve tarihini gösterir.

- Bir satırın fiyatı yoksa **toplam gösterilmez**.
- Bir miktar üst sınırsa ara toplamda **en çok** yazar.
- Ücretlerin süresi dolduktan sonra, **Yine de bu ücretleri kullan**'a basana kadar yalnızca miktarları görürsün.
- Bir **bağlantı** açtığında, sen o cihazda isteyene kadar fiyatlar gizli kalır.

Kart dosyanın parçası değildir ve yalnızca matbaan fiyat teklifi verebilir.
:::

<!--i:eti-pen-->
## Başka uygulamalarda düzenlenebilir kalan dosyalar

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Ajanda ve diğer araçlar, her sayfa için bir slaytla PowerPoint dışa aktarır. Çalışma arkadaşın metni ve şekilleri düzenleyebilir, görselleri çıkarabilir.

![PowerPoint seçili dışa aktarma paneli: sayfa başına bir slayt, metin ve şekiller düzenlenebilir kalır](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details PowerPoint'te neler düzenlenebilir kalır
- **Metin**, aynı yazı tipi, boyut, renk, kalınlık ve hizalamayla metin kutusu olur.
- **Logolar ve simgeler** SVG görsellerdir. Birini düzenlemek için PowerPoint'te **Convert to Shape** seçeneğini seç.
- **Görseller** tam çözünürlükte ve ayrı kalır. Kırpılmış bir görsel gizli bölümünü korur. Filtre veya karışım görselin parçası olur.
- **Arka planlar, kenarlıklar ve çizgiler** şekle dönüşür. Lolly Design'daki daireler, elipsler ve haplar şekil kalır.

Yerleşim yaklaşıktır. Karmaşık bir filtre veya maske görsele dönüşür. Bütün slaytlar ilk sayfanın boyutunu alır.

Lolly'ye sunum getirmek için [Bir sunumu yeniden markala](/info/rebrand.html) veya [Bir tasarım içe aktar](/info/design-import.html) sayfasına bak.
:::

::: details Penpot
SVG dışa aktaran araçların çoğu **Penpot** dosyası (`.penpot`) da dışa aktarır. Penpot'ta bir proje seç ve **Import**'a bas. Penpot'u Lolly'ye bağlarsan **Penpot'a gönder** dosyayı senin için içe aktarır.

- Metin, şekiller, yollar, gradyanlar ve görseller düzenlenebilir kalır.
- Tasarım sisteminden gelen bir renk veya yazı tipi, bağlı bir belirteçtir. Belirteci değiştirdiğinde onu kullanan bütün şekiller değişir.
- Tasarımın tamamı Assets panelinde bir bileşendir.
- Karmaşık bir çizim veya canlı tuval görsele dönüşür.

Lolly Design'daki her çerçeve bir tahta olur. Tasarım sisteminin renkleri, tipografileri ve belirteçleri de girer. Değişen bir belirteci geri getirmek için dosyayı [Lolly Design System Setup](/info/brand-studio.html) içinde içe aktar.
:::

::: details Word, OpenDocument ve InDesign
**Lolly Doc Studio**, düzenleyebileceğin paragraflar ve başlıklarla **Word** (DOCX) ve **OpenDocument** (ODT) dışa aktarır. Word dosyası tasarım sisteminin yazı tiplerini ve metin rengini, senin seçtiğin sayfa boyutunu kullanır.

**Lolly Design**, **InDesign IDML (static subset)** dışa aktarır: metin, dikdörtgenler, ovaller ve PNG veya JPEG görseller; her çizim tahtası için bir karşılıklı sayfa. InDesign'da görsel bağlantılarını, yazı tiplerini ve metnin satırlara bölünmesini kontrol et. Efektler, animasyon, birleşik metin akışları ve desteklenmeyen şekiller dışa aktarmayı durdurur ve bir rapor bunları listeler. Bitmiş iş için PDF gönder.
:::

::: details Zaman çizelgeleri: dotLottie ve Premiere
**dotLottie**, Lolly Design zaman çizelgesinden Lottie araçlarında düzenleyebileceğin bir animasyon yapar. Dosyanın neleri koruduğunu [Lottie animasyonları](/info/sequence-editor.html#lottie-animations) listeler. **Premiere XML + media**, klipleri ve orijinal medyalarını Premiere için paketler. Bkz. [Premiere XML aktarımı](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (kurs paketleri)
**Ayarlar → Ek seçenekler** bölümünde **Eğitim ve kurslar** ayarını aç. Sonra bir araçta ya da Projeler'de bir klasör veya seçim için **Kursu dışa aktar**'ı seç. Lolly Design'da **SCORM (LMS)** formatını seç ve **İndir**'e bas.

1. İçeriği ve sırayı kontrol et.
2. Her kaynak için durağan sayfa, video, ses veya indirme seç; ders metni ve açıklamalar ekle.
3. Kursu önizle.
4. Website, SCORM 1.2, SCORM 2004 4th Edition veya deneysel bir xAPI hedefi seç ve ZIP'i indir.

Katılımcılar zorunlu her dersi onaylamalı ve Finish'i seçmelidir. Paket için Lolly hesabı gerekmez. Website ZIP'ini bir web sunucusuna koy ya da LMS ZIP'ini değiştirmeden içe aktar ve kursu paylaşmadan önce orada dene. Kılavuzun tamamı [Kurs oluştur](/info/training-creators.html) sayfasında.
:::

### DXF (kesim dosyaları)

Lazer kesiciler, folyo kesiciler ve CNC makineleri DXF okur. Bir Sokak Haritası tasarımının tamamı konturdur, bu yüzden her yol bir kesim yoluna dönüşür.

::: showcase
![Krem üzerine mürekkep renginde Paris'in Street Map render'ı - saf çizgisel çizim, bu yüzden kesiciye aktarılırken her çizgi korunur](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Yedi kesim yolu olarak Paris.
:::

::: details DXF dosyasının dışarıda bıraktıkları
Lolly Asset Export, Diyagramlar, Büyüme, Lolly Logo Wall, QR Kodu, Yönlendirme, Sokak Haritası ve Wordmark; milimetre cinsinden anahatlarla AutoCAD R12 formatında DXF dışa aktarır. Metin anahata dönüşür. Her renk, çoğu zaman kesicinin işlemini belirleyen en yakın AutoCAD Color Index rengi olur.

Fotoğrafın veya filtreli bir alanın kesim yolu yoktur; dışa aktarma o alanı dışarıda bırakır ve seni uyarır. Görselleri korumak için SVG veya PDF kullan. [Yedek yazı tipi](/info/fallback-fonts.html) dahil hiçbir yazı tipinin karşılamadığı metin, dışa aktarmayı metni gösteren bir iletiyle durdurur.
:::

<!--i:eti-film-->
## Hareket ve ses

### Video

**MP4** veya **WebM** seç, sonra **Süre**'yi ayarla. **Başlama gecikmesi**, yazı tipleri ve animasyonlar otursun diye kayıttan önce biraz bekler.

![Animasyonlu dışa aktarmanın zamanlama ayarları: Start after, Duration, Shutter angle ile Motion blur ve Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

Sunum için Lolly Design'da Sun menüsünü aç ve **Slaytları video olarak dışa aktar**'ı seç.

::: details Kalite, kodekler, altyazılar ve müzik
- **Kalite**'de Daha küçük dosya, Dengeli ve En iyi kalite var. **Gelişmiş**'te **Codec**, **Kare hızı**, **Hız modu** ve **Kodlayıcı** var.
- **Hareket bulanıklığı** (Kapalı, Draft quality, Standart veya Yüksek) hızlı hareketi bulanıklaştırır ve dışa aktarmayı yavaşlatır. Miktarını **Deklanşör açısı** belirler.
- **Canlı kaydet**, tarayıcının desteklediği yerde ekranındaki önizlemeyi gerçek zamanlı kaydeder.
- **Altyazılar** videoya **Gömülü parça** veya videonun yanına **Yan dosya .vtt + .srt** ekler.
- **Ses parçası**; klip boyunca döngüye giren veya kliple biten, geçişleri ve düzeyi olan bir müzik ekler. **Duck to**, klipte ses varken müziği kısar.
- **Slaytlar** kendi süreleri kadar, süreleri yoksa **Süre** kadar oynar. Slayt geçişi erime olarak oynar.

Tarayıcı MP4 veya WebM yapamıyorsa birini isteyen bağlantı sana diğerini verir. Uzun bir kayıt kare veya süre kaybederse dışa aktarma paneli farkı gösterir. Bağlantıda `vq`, `codec`, `fps`, `seconds` ve `wait` kullan ([URL parametreleri](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details Tarayıcıda oynayan animasyon
Zamanlanmış bir Lolly Design belgesinden veya Kod Parçası'ndan alınan **HTML**; oynatma, sarma ve ses denetimleri olan tek bir dosyadır. Yazı tipleri, görseller ve ses içindedir, dosya çevrimdışı oynar. Sahneleri olan bir filmde menü de bulunur. Video, Lottie veya 3D klip içeren bir sekans henüz HTML olarak dışa aktarılamaz; onun yerine video dışa aktar.
:::

::: details Zamanlanmış bir kompozisyondan durağan görseller
Bir [Sequence](/info/sequence-editor.html) zaman çizelgesinden alınan durağan görsel, oynatma kafasındaki karedir. Oynatma kafasını istediğin ana getir, sonra dışa aktar.

Birkaç görsel için boyutun yanındaki **Kareler** sayısını ayarla; en fazla 64. Lolly sekansı eşit parçalara böler ve her birinin ortasını alır.

::: figure exporting-contact-sheet
Tek bir sekanstan dört kare.
:::

PNG, JPG, WebP ve SVG bir ZIP içinde gelir: `<name>-01.png`, `-02.png` ve devamı. PDF'te her kare için bir sayfa vardır. Bağlantıda [`cuts=`](/info/url-export.html#contact-sheets) kullan.
:::

::: details Yayıncılık altyazıları
Captions aracı, SRT ve VTT dosyalarıyla aynı sözler ve zamanlarla **TTML** ve **SCC** de dışa aktarır.

- **TTML**, alt ortada tek bölgesi olan IMSC1.1 Text Profile'dır. Altyazılar için ayrı renk, yazı tipi veya konum yoktur.
- **SCC**, kanal 1'de, drop-frame zaman koduyla saniyede 29,97 karede CEA-608 pop-on altyazılar içerir. Her altyazı 32 sütunda satır atlar ve en fazla 15 satırdır. CEA-608 setlerinin dışındaki bir karakter dışa aktarmayı durdurur ve ileti karakteri gösterir. Zamanında yüklenemeyen bir altyazı birkaç kare geç başlar.

Lolly roll-up veya paint-on altyazı yazmaz. SCC bir yayın aracında veya donanım çözücüde denenmedi, bu yüzden önce kendi sisteminde bir dosya dene.
:::

### Animasyonlu görseller

**GIF** her yerde oynar, sohbet ve e-posta için uygundur ama az rengi vardır. **APNG** ve **Animasyonlu WebP** tam renkli ve saydamdır. Hiçbirinde ses yoktur.

### Ses

Lolly Audiogram sesini kaydeder veya eklediğin bir klibi alır ve **MP3**, **WAV**, **M4A** veya **Opus** olarak kaydeder. Sıkıştırılmamış bir WAV'ı, ses düzeyini değiştirmeden ve geçiş eklemeden kırpmak orijinal örnekleri korur.

<!--i:eti-copy-->
## Aynı anda birçok dosya

| Elinde olan | Kullan |
|---|---|
| Her dosya için bir satırı olan tablo | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) bitmiş dosyalardan bir ZIP yapar |
| Projeler'de kaydedilmiş işler | **Seçimi oluştur** veya **Klasörü oluştur** |
| Birkaç tasarımda aynı değişiklik | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) onları yan yana açar |

::: details Birden çok sayfası olan araçlar
Booklet, Baskı Sayfası, Lolly Doc Studio ve Lolly Markdown Slides; PNG, JPG, WebP ve SVG'yi her sayfa için ayrı dosya olarak bir ZIP içinde dışa aktarır. Baskı Sayfası, tabakanın tamamını ve kesim işaretlerini belirlediğin DPI değerinde korur. Açık kaynaklı `community` klasöründeki Battlecards, tablonun her satırını tek bir PDF'in bir sayfasına dönüştürür.
:::

<!--i:eti-palette-->
## Renk ve HDR

Ekran dosyaları sRGB, baskı dosyaları CMYK kullanır. **HDR** kartı marka renklerini ve beyaz metni HDR ekranda daha parlak yapar, koyu alanlar koyu kalır. Kart varsayılan olarak kapalıdır.

::: details HDR (parlak renkler)
Kart PNG, JPG, AVIF, TIFF, MP4 ve WebM için görünür. Dört kaydırıcısı var: **White** (en parlak nokta, 400 ile 2000 nit arası), **Reach** (parlaklığın tonların ne kadar içine gittiği), **Dark lift** (`0` koyuları koyu tutar) ve **Focus** (renk zenginliği).

Parlaklığı Apple cihazlarında Önizleme, Göz At ve Safari'de, HDR monitörde ise Chrome'da görürsün. SDR ekranda dosya normal görünür.

::: warning Birçok platform HDR'yi kaldırır
Yüklediğin dosyanın yeni bir kopyasını kaydeden bir platform görseli koyu veya soluk bırakabilir. HDR'yi ekranın veya sitenin senin kontrolünde olduğu yerde kullan.
:::

Bağlantıda `hdr=1` kullan; White, Reach, Dark lift ve Focus için `hdr=1600-60-0-50` yaz. [Komut satırında](/info/cli.html) `--hdr=1` PNG ve JPG ile çalışır. Düzenlerken HDR orijinallerini korumak için [Geniş renk ve HDR düzenleme](/info/hdr-editing.html) sayfasına bak. Her dosyanın neler içerdiğini [hdr hakkında daha fazlası](/info/url-parameters.html#more-on-hdr) listeler.
:::

::: details Renk profilleri
- **PNG ve JPG:** gömülü profille sRGB.
- **TIFF:** sıkıştırılmamış sRGB.
- **Print PDF:** CMYK; baskı standardı çıktı amacında (output intent) yazar.
- **Print TIFF:** CMYK pikseller; baskı standardı meta veride yazar, gömülü profil yoktur.
- **SVG:** sRGB.
- **EMF ve EPS:** aygıt RGB'si. **EPS (CMYK)** aygıt CMYK'sıdır.
- **DXF:** AutoCAD Color Index.

Telefon tarayıcısı TIFF gösteremediği için iki TIFF formatı da bilgisayar gerektirir.

SVG, EPS ve DXF metni anahata dönüştürür. **Ana hat yazı tipleri** kutusunu işaretlemediğin sürece EMF, Office ve Google Slides'ın düzenleyebileceği metni korur. Vektör bir PDF'te anahata dönüşen metin yine aranabilir ve kopyalanabilir. Bağlantıda seçim yapmak için [`_text`](/info/url-parameters.html#the-file) kullan. Lolly'nin renkle nasıl çalıştığını [Motorda renk](/info/colour-engine.html) açıklar.
:::

::: details PDF/X-4 ve kendi baskı profilin
PDF/X-4'e uyan bir Print PDF için kendi CMYK profilini yükle ve **Profil** kartında **Embed** satırını seç. Yerleşik FOGRA39 profili renkleri dönüştürür ama dosyaya gömülmez, çünkü PDF/X-4'ün kabul ettiğinden daha yeni bir sürümdür. Dönüştürülemeyen RGB çizimler, **Damga ayrıntıları** veya **Güçlü** parola da PDF/X-4 beyanını engeller. Ayrıntılar [Print PDF ne zaman PDF/X-4 beyan eder](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4) bölümünde.
:::

<!--i:eti-badge-check-->
## Dosyaya neler kaydedilir

Lolly dosyanın nasıl yapıldığına ilişkin kayıtlar ekler. Onları görmek için dışa aktarma panelinde **İçerik beyanları**'nı aç ve istemediklerinin işaretini kaldır.

::: figure exporting-what-travels
Her kayıt, varsayılanı ve bağlantı parametresi.
:::

::: details İşin için lisans seç
**Lisans** *Yok (tüm hakları saklıdır)* ile başlar. CC0 1.0, Public Domain Mark 1.0 veya bir Creative Commons 4.0 lisansı (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND veya BY-NC-ND) seçebilirsin. Lisansın adı ve bağlantısı dosyanın meta verisine ve Content Credential'ına girer. Lolly koşulları denetlemez veya uygulatmaz. Seçim belgeyle birlikte kaydedilir. Bağlantıda `licence=` kullan. Claim aracının kendi lisans alanı vardır.
:::

::: details Kaynak bilgisi ve filigran
**Meta veri.** Formatta bu alanlar varsa dosyada yazılım, kaynak, aracın adı ve atıf satırın bulunur. Hiçbir şey yüklenmez.

**DRAFT damgası.** Deneysel bir araç görünür bir damga basar. Damgayı dışarıda bırakmak için **Include DRAFT stamp** kutusunun işaretini kaldır.

**Lolly Imprint.** Bu görünmez filigran PNG, JPG, JPEG XL, WebP, AVIF, TIFF ve BMP dosyalarında, ayrıca Lolly'nin bir PDF veya PowerPoint dosyasına çizdiği görsellerde varsayılan olarak açıktır. Senin görsellerine asla eklenmez. Yeniden sıkıştırmadan sonra da kalır, böylece [Lolly Verify](/#/verify) bir kopyayı yine tanıyabilir. Bir ipucudur, bir görselin nereden geldiğini kanıtlamaz. Kişisel veri içermez. **Lolly Imprint** kutusunun işaretini kaldır veya `imprint=0` kullan. Yeniden kodlanan bir AVIF'te kalıp kalmadığı ölçülmedi. [Imprint nasıl çalışır](/info/what-verify-checks.html#the-lolly-imprint)

**Kalıcı kimlik bilgisi.** Bu ikinci filigran, diğer araçların da okuyabildiği TrustMark formatını kullanır. Bir kez model indirdiği ve her dışa aktarmayı yavaşlattığı için varsayılan olarak kapalıdır. Web uygulamasında PNG, JPG, WebP, AVIF ve TIFF ile çalışır. Bağlantıda `durable=1` kullan.
:::

::: details Tasarım sistemi kaydı
Dosya; tasarım sistemini, yayımlanmış sürümünü ve [renk varyantını](/info/colourways.html) *Records: Acme · Colourway: Beach* gibi bir satırla kaydeder. **İçerik beyanları**'ndaki **Tasarım sistemi** kartı, dışa aktarmadan önce sözcükleri aynen gösterir; Lolly Design bunları *Dışa aktarımlara gömülü* altında listeler. Kaydı dışarıda bırakmak için kartın işaretini kaldır. Bir tasarım sisteminin adı müşterinin adı olabilir, bu yüzden önce sözcükleri oku.

Açıklamada renk varyantı da var: *"Made with https://lolly.tools : Chart (Beach colourway)"*. Açık veya koyu seçimi kaydedilmez.

[Lolly Verify](/#/verify) kaydı **Tasarım sistemi** olarak gösterir. *Recreate with these settings* aracı aynı sürüm ve renk varyantıyla yeniden açar. Bu cihazda o tasarım sistemi yoksa araç etkin olanla açılır.

Şu çalıştırmalar kaydı dışarıda bırakır: Lolly Batch, Projeler'den dışa aktarılan bir klasör ve bir 3D koleksiyonu; terminal uygulamasında ise CSV toplu işi, Projeler dışa aktarması ve hepsini render etme görünümü. Tasarım sistemini kaydetmek için araçtan tek bir dosya dışa aktar.

Kaydı dışarıda bırakmak için bağlantıda `_madewith=0`, komut satırında `--no-madewith`, MCP sunucusunda `madeWith: false` kullan.
:::

::: details Kayıtta marka becerileri, marka sayfaları ve iş ortağı şirketler
**Marka becerileri.** Bir ajan uyduğu [marka becerilerini](/info/brand-skills.html) listelediğinde kayıtta her biri revizyonuyla yer alır, örneğin *Guided by: acme-brand 1.0*. Lolly işi bir beceriye göre sınamaz. Liste yalnızca [MCP sunucusunun](/info/mcp.html) `brandSkills` bağımsız değişkeninden gelir, bu yüzden uygulamada yapılan bir işte bulunmaz. Kurum içi bir becerinin metni asla kaydedilmez. MCP sunucusundan gelen bir PDF veya JPEG listeyi yalnızca Content Credential'ında tutar; bu dosyalar için `c2pa` ver.

**Marka sayfası.** Tasarım sisteminin yayımcısı, [marka sayfasının](/info/brand-page.html#lead-back-from-your-files) adresini kayda ekleyebilir. Ayar varsayılan olarak kapalıdır; kopyalanan veya içe aktarılan bir tasarım sistemi de ayar kapalı gelir. Yönetilen bir tasarım sistemi, yöneticisinin belirlediği adresi korur.

**İş ortağı şirket.** Lolly Work iş ortağı programından çıkan bir iş; şirketi, programı ve şirket bilgilerinin revizyonunu, örneğin *Partner: Northwind IT (Resellers, EMEA)*, ayrıca iş ortağı kitinin revizyonunu kaydeder. Kişi, iletişim bilgisi, adres veya para birimi kaydetmez. Bkz. [Dosyalarda iş ortağı kaydı](/info/manage/partner-programmes.html#the-partner-record-in-files).

Bunların hepsini dışarıda bırakmak için **Tasarım sistemi** kartının işaretini kaldır.
:::

::: details Her format tasarım sistemi kaydını nerede tutar
- **Content Credential:** `tools.lolly.export` beyanındaki `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` ve `brandPage`.
- **PNG, JPEG, WebP ve JXL:** XMP paketinde `lolly:` özellikleri olarak aynı değerler, `https://lolly.tools/ns/export/1.0/` ad alanında.
- **SVG:** `<metadata>` bloğunda aynı `lolly:` özellikleri.
- **PDF:** *Design system: Acme* ve *Colourway: Beach* gibi anahtar sözcükler.

HTML, Markdown ve CSS kaydı yalnızca Content Credential'ında tutar. CSV, JSON, takvim dosyaları, EPS, EMF, DXF ve BMP kayıt tutamaz, bu yüzden kart görünmez. Komut satırının tarayıcı olmadan çizdiği bir PNG kaydı yalnızca kimlik bilgisinde tutar.
:::

::: details Content Credentials (C2PA)
Content Credential, dosyayı neyin ne zaman yaptığının imzalı bir [C2PA](https://c2pa.org) kaydıdır. Dosyada sonradan yapılan bir değişiklik bozuk kayıt olarak görünür. **C2PA** kartı neredeyse her araçta işaretlidir. Kimlik bilgisini dışarıda bırakmak için kartın işaretini kaldır veya bağlantıda `c2pa=off` kullan. O zaman bir SVG, içindeki çizimlerin kimlik bilgisini de kaybeder. Lolly cihazında imzalar ve anahtar cihazdan asla çıkmaz.

**Formatlar.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus ve FLAC, ayrıca bunların ZIP içindeki hâlleri. ICO, EPS, EMF, DXF, BMP, PowerPoint, Office formatları ve diğer metin ve veri formatları kimlik bilgisi taşıyamaz. WebM, OGG ve Opus dosyalarındaki kimlik bilgisini yalnızca Lolly Verify okuyabilir. Diğer okuyucular için SVGZ'nin önce açılması gerekir.

**Kimlik bilgisi neleri kaydeder**

- Aracı, uygulamayı, zamanı ve bir Lolly Design sayfasını hangi render motorunun çizdiğini.
- [Tasarım sistemini ve renk varyantını](#the-design-system-record).
- Ayarlarını. Menü seçimleri, sayılar, anahtarlar ve renkler olduğu gibi kaydedilir. Yazdığın başlıklar, adlar, notlar, bağlantılar ve tarihler yalnızca parmak izi olarak kaydedilir, böylece kimse dosyadan bu sözcükleri okuyamaz.
- Yazar olarak adını ve e-postanı, yalnızca **Ayarlar → Tercihler → Bilgilerin** bölümünde **Oluşturmak için bilgilerimi kullan** açıksa.
- Sayfadaki, kendi kimlik bilgisi olan görselleri ve içlerinde kayıtlı yapay zekâ kaynağını. Darkroom, Filtre ve Lolly Asset Export için görsel, orijinal olarak kaydedilir.
- Emoji gibi [atıf yapılan eserleri](#source-credits) ve video veya ses dışa aktarmalarındaki [kayıtlı melodileri](/info/generated-music.html#what-a-track-records). Melodiyi yapan kişi yalnızca **Oluşturmak için bilgilerimi kullan** açıksa kaydedilir.
- [Bir kayıttan](/info/batch.html#start-from-a-recording) kesilen klip için: kaydın dosya adını ve parmak izini, kesimin başını ve sonunu. Sözler, konuşanlar ve klasör dışarıda bırakılır.
- Kaydedilmişse Lolly Work'teki [bir onayı](/info/work-approvals.html#review-an-exported-file): kimliğini, tarihini ve incelenen dosyanın parmak izini. Ad, e-posta veya yorum içermez.
- [Bir amaçtan](/info/visual-intent.html#what-goes-in-the-file) yapılan dosya için: amacı, aracı ve dili. İstem parmak izi olarak kalır; render'ı çalıştıran kişi veya ajan sözcüklerin kaydedilmesini isterse istem de yazılır.

**Başkaları ne görür.** Adobe uygulamaları, `c2patool` ve contentcredentials.org/verify kimlik bilgisini okuyabilir. Anahtar senin cihazında yapıldığı için imzalayanı *unverified* (doğrulanmamış) gösterirler. [Doğrulanmış bir kimlikle](/info/content-credentials-identity.html) imzalamak için **Ayarlar → Tercihler → Content Credentials** bölümünde kaydol.

Bir dosyayı kontrol etmek için [Lolly Verify](/#/verify)'a bırak veya `lolly validate <file>` çalıştır. Parolalı bir PDF kimlik bilgisi taşıyamaz. Kendi dosyanı değiştiren yardımcı araçlar kimlik bilgisi eklemez.
:::

::: details Kaynaklara atıf
Bir tasarım başkasının eserini, örneğin bir emoji setini kullandığında kimlik bilgisi eseri, üreticisini, lisansı ve nelerin değiştiğini kaydeder. **İçerik beyanları**'ndaki **Kaynak kredileri** satırı, indirmeden önce her kaynağın ne istediğini gösterir. İndirdikten sonra Lolly atıfları doğrulamak için dosyayı okur. Lisans sana seçenek bırakıyorsa bir kart seçenekleri gösterir. Lolly indirmeyi asla engellemez. Tek bir SVG olarak çizilen araçlarda emojiler cihazından gelir ve atıf taşımaz. Lisanslar [Yaratıcı haklar ve atıflar](/info/creative-rights.html) sayfasında listelenir.
:::

<!--i:eti-lock-->
## Parola koruması

PDF veya ZIP için **İçerik beyanları** içinde **Parola**'yı aç ve bir parola yaz. Gizli bir dosya için **Strong: Encrypted AES-256** seçeneğini seç. **Weak: Simple Password** dosyanın yalnızca öylesine açılmasını önler.

::: details Her kilit neyi kapsar
- **Weak PDF:** baskı işareti veya taşma payı olmayan bir RGB PDF için 40 bit RC4. Parola düz ASCII olmalıdır ve yalnızca ilk 32 karakter sayılır.
- **Strong PDF:** Print PDF'ler ve toplu iş ZIP'indeki PDF'ler dahil her PDF için AES-256 (PDF 2.0). Print PDF; CMYK'sını, işaretlerini ve çıktı amacını korur ama PDF/X-4 beyan edemez.
- **ZIP:** ZIP dışa aktarması, Projeler'den bir klasör veya bir toplu iş. Parola içteki her dosyayı ZipCrypto (Weak) veya AES-256 (Strong) ile kilitler. İçteki bir PDF de AES-256 ile kilitlenir.

Boş parola kilit yok demektir. Lolly yazdığın parolayı asla bağlantıya koymaz. `?password=` içeren bir bağlantı bir kez çalışır ve Lolly parolayı adresten siler ([password hakkında daha fazlası](/info/url-parameters.html#more-on-password)).

Paylaşım bağlantısına parola koymak için [Bağlantı paylaş](/info/using.html#the-link) bölümüne bak.
:::

<!--i:eti-link-->
## Kopyala, paylaş veya gönder

- <!--i:photos--> **Kopyala** dosyayı panona koyar. Tarayıcı görsel kopyalayamıyorsa Lolly dosyayı indirir.
- <!--i:folder--> **Keep editable** tasarımı Projeler'e kaydeder, böylece sonra değiştirebilirsin.
- <!--i:link--> **Paylaş** [bir bağlantı veya .lolly dosyası](/info/using.html#sharing-your-work) yapar.
- <!--i:upload--> **Gönderilecek kişi** dosyayı Google Drive gibi bağladığın bir hizmete koyar.
- <!--i:layers--> **More ways to save and reuse** içinde **Save to Projects folder…**, **Save output to Assets** ve **Make many versions** var.

::: details Google Drive, Nextcloud, S3, Dropbox ve OneDrive'dan paylaşım bağlantıları
Bir dosyayı gönderdikten sonra **Paylaşım bağlantısı oluştur**, ikinci bir yükleme yapmadan o hizmette bir bağlantı yapar. Paylaş iletişim kutusundaki **Bulutun üzerinden paylaş**, `.lolly` dosyasını gönderir ve bağlantısını aynı anda yapar. Panel, bağlantıyı kimin açabileceğini ve süresinin ne zaman dolacağını gösterir.

Paylaşımı durdurmak için Paylaş iletişim kutusunda **Paylaştığın bağlantılar**'ı aç. Nextcloud bağlantısının parolası ve bitiş tarihi olabilir. S3 bağlantısı 1 ile 7 gün arasında geçerlidir ve erken durdurulamaz. Lolly dosyanın veya oturumunun kopyasını sunucuda tutmaz. Her hizmetin ne aldığını [Gizlilik](/info/privacy.html#every-network-request-the-app-can-make) listeler.
:::

::: details Lolly Work ile onaylar ve teslimat (isteğe bağlı)
[Lolly Work kullanan bir kuruluş](/info/organisation.html), üyelerinin göreceği formatları ve ayarları seçebilir. Bir dosya onay gerektiriyorsa **İndir** düğmesinin yerini **Onay iste** alır.

Lolly Work bir dosyayı onay adımları, makbuzlar ve denetim kaydıyla S3, WebDAV ve HTTP hedeflerine de teslim edebilir. Bu teslimat dosyayı kuruluşun hizmetine gönderir. Normal bir indirme cihazında kalır. İşletmeciler [teslimat kılavuzunu](/info/work-delivery.html) ve [CLI toplu işleri ve otomasyon](/info/cli-automation.html#organisation-jobs-with-lolly-work) sayfasını okuyabilir.
:::

::: details Bağlantılar ve CLI için format kimlikleri
Bağlantıda `format=png` kullan. [Komut satırında](/info/cli.html) `--export=png` kullan. Bütün değerleri [Açıldığında iş yapan bağlantılar](/info/url-export.html#every-format-value) listeler. Komut satırı `svgz`, `wmf`, `bmp`, `aac`, `ogg` ve `flac` da kabul eder; `rpm` ve `tar.gz` paket formatları dosyayı bir Linux paketine koyar.
:::
