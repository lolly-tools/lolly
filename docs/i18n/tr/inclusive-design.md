# Kapsayıcı tasarım

Hareketi azaltabilir, karşıtlığı artırabilir, metni büyütebilir, renkli önizlemeleri gizleyebilir ve Lolly'yi 25'ten fazla dilde kullanabilirsin. Bu ayarlar uygulamayı değiştirir, dışa aktarımlarını olduğu gibi bırakır.

*Son güncelleme: 30 Aralık 2026*

> **Anlayışımız.** Açık kaynak topluluğu hepimizi kapsar. Herkesin okuyabildiği,
> çalıştırabildiği ve değiştirebildiği bir yazılım, bu açıklığı ancak herkes onu
> gerçekten kullanabildiğinde hak eder: ne görürse görsün, ne duyarsa duysun,
> nasıl algılarsa algılasın, hangi dili konuşursa konuşsun, neye inanırsa inansın.
> Bu yüzden uyarlamayı bir ödün değil, bir kutlama sayarız: Lolly'yi birisi için
> daha sakin, daha sesli, daha büyük veya daha tanıdık yapan bir tercih, ürünün
> eksik bir hâli değildir. Ürünün ta kendisidir ve birimizi daha olduğu yerde karşılar.

::: cards
- <!--i:eti-sliders--> **[Dört anahtar, tek kart](#accessibility-settings)** Reduce motion, High contrast, Large text ve Hide colourful previews. Her biri sen açana kadar kapalıdır ve hiçbiri tuvaline veya dışa aktarımlarına dokunmaz.
- <!--i:eti-volume--> **[Daha sakin veya daha zengin](#turning-it-down-turning-it-up)** Arayüzü yalınlaştır ya da sesi ve müziği aç. Her katmanın kendi anahtarı var.
- <!--i:eti-globe--> **[Senin dilin](#your-language)** 25'ten fazla dil, sağdan sola düzenler ve kendi yazısıyla listelenen her dil.
:::

<!--i:eti-pen-tool-->
## İşin senin kalır

Lolly yaratıcı bir araçtır: insanlar buraya kendilerini anlatan şeyler yapmaya gelir. Aşağıdaki her uyarlamanın kuralı da budur: **uygulamayı ayarlamak asla işini ayarlamaz**.

Erişilebilirlik tercihleri Lolly'nin kendi arayüzünü yeniden biçimlendirir: menüler, kartlar, gezinme ve yazı. Araç tuvalinin veya dışa aktarma aşamalarının içine asla ulaşmayacak şekilde yapıldılar; bir tercihin stilleri bunlardan birine ulaşırsa otomatik testler derlemeyi durdurur.

<!--i:eti-sliders-->
## Erişilebilirlik ayarları

Lolly, sistemin koyu modu ve azaltılmış hareket tercihi gibi platform sinyallerini izler. Form alanları sistemin artırılmış karşıtlık ve zorunlu renk modlarına da uyar; iPhone ve iPad uygulaması sistemin metin boyutunu izler. Lolly bunlara, **Ayarlar**'daki sade bir kartta kendi isteğe bağlı dört tercihini ekler:

- <!--i:pause--> **Reduce motion** uygulamadaki geçişleri, kaymaları ve hareketli süslemeleri kapatır. İşletim sisteminin azaltılmış hareket ayarını asla geçersiz kılmaz: uygulamanın sakinleşmesi için ikisinden biri yeter ve Lolly'nin anahtarını kapatmak seçimi yeniden sisteme bırakır. Açıkken sunumda kaydırmak yine slaydı değiştirir, ama slayt parmağını izlemez. Hareketli dışa aktarımlar aynen tasarlandığı gibi hareket etmeye devam eder.
- <!--i:sunburst--> **High contrast** işinin çevresindeki kenarlıkları, metni ve odak halkalarını belirginleştirir. Tasarım sisteminin ana rengiyle yazılan sözcükler APCA Lc 75'e ulaşır, klavye odak halkası 3 piksele çıkar ve iki yanında sayfa renginde birer şerit olur. Marka renklerin ve tuvalin ayarladığın gibi kalır.
- <!--i:font--> **Large text** uygulamanın yazılarını ve simgelerini beşte bir büyütür; üst satır ve standart denetimler de onlara yer açmak için büyür. Belgeler de, hem uygulamada hem lolly.tools/info adresinde, buna uyar. Sistem metin boyutu daha büyük ayarlanmış bir iPhone veya iPad'de ikisinden büyük olan geçerlidir.
- <!--i:eyeoff--> **Hide colourful previews** galerideki önizleme görsellerinin yerine sakin simge ve metin kartları koyar, proje küçük resimlerinin rengini ve karşıtlığını yarıya indirir; böylece renk gürültüsü olmadan tanınır kalırlar. Bir aracın içine girdiğin anda bütün renkler geri gelir, yani yoğun görseller yalnızca çalışmayı seçtiğin yerde görünür.

![Ayarlar'daki Erişilebilirlik kartı: her birinin yardım ipucu olan dört sade anahtar (Reduce motion, Hide colourful previews, High contrast ve Large text), ardından sağ veya sol seçenekli Baskın el ayarı ve Sound shape kaydırıcısıyla Ses anahtarı](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Da11y-section&width=430&height=900&dpi=192&waitMs=2000&scrollDepth=1300&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D&walker=1&format=svg&cropSelector=.profile-card--a11y&dark=1&filename=incl-a11y-card)

::: details Reduce motion neleri durgun tutar
Reduce motion ister sistemden ister Lolly'nin kendi anahtarından gelsin:

- ilk ziyaret karşılaması lolipopunu çizmek yerine bitmiş hâliyle gösterir;
- Lolly bir dosyayı okurken veya bir görünüm uygularken simgesi hareket etmez, boş odalardaki çizgi hayvanlar da durur;
- galerideki hareketli kapaklar tek bir karede kalır ve telefonda kapaklar ortadan geçerken Cover Flow titreşim vermez;
- Design'ın yakınlaştırma rakamları yuvarlanmadan anında değişir;
- Neurospicy oynatıcısının görselleştiricisi başlamaz, seviye göstergeleri düz durur;
- müzik üretecinin karıştırma düğmesi dönmez;
- açtığında Jelly efektleri ve Wobbly pencereler de aynı ayara uyar;
- belge sayfaları da aynı anahtarı okur.
:::

Aynı kartta **Baskın el** de var. Lolly'nin bir aracı iki bölmede gösterdiği katlanabilir telefonda, iPhone Duo'da veya kareye yakın dokunmatik ekranda denetimler, çizdiğin elin karşı tarafında durur ([Katlanabilir telefonlar ve iPhone Duo](/info/using.html#foldables-and-iphone-duo)).

Bunları hemen ayarlayabilirsin: [Erişilebilirlik ayarlarını aç](/#/settings?focus=a11y-section). Ayarlar'da Erişilebilirlik'in yan listede kendi satırı var ve uygulamanın araması her anahtarı insanların aklına gelen sözcüklerle, örneğin hareket, karşıtlık veya büyük yazı ile bulur; böylece sayfayı bu hâliyle zor okuyan biri bile anahtarlara ulaşabilir.

Uygulama, bu tercihlerin yanında klavye ve ekran okuyucuyla çalışacak şekilde yapıldı:

- **Adlar ve durumlar.** Denetimlerin erişilebilir adları ve basılı durumları vardır, değişiklikler ekran okuyuculara duyurulur.
- **Klavye yolları.** **Skip to content** bağlantısı odağı sayfanın içeriğine taşır. Açılan pencereler Escape ile kapanır, çizim araçları tek tuşa yanıt verir, ok tuşları seçtiğin nesneyi kaydırır ve klavye odağı görünürdür; yüksek karşıtlıkta daha da belirginleşir.
- **Cover Flow.** Galerinin Cover Flow'unu kaydırdığında, kapaklar durunca ekran okuyucun ortadaki aracı ve sırasını duyurur, örneğin "Grafik, 2 / 6".
- **İlk ziyaret karşılaması.** Bir iletişim kutusu değil, galerinin köşesinde küçük bir karttır; bu yüzden odağı almaz: klavye, eylemine okuma sırasında ulaşır ve Escape karşılamayı kapatır.
- **Kaydedilmiş bir belgeyi açma.** Araç ancak düzenleyici girdi almaya hazır olunca duyurulur, böylece hemen ardından yazdığın hiçbir şey kaybolmaz. Açılış kartı odağı başlığına koyar, bu yüzden yanlışlıkla basılan Boşluk veya Enter açılışı iptal edemez.
- **Telefon kadranları.** Lolly Darkroom'un telefonda gösterdiği cetvel kadranları, yardımcı teknolojiler için standart kaydırıcılardır ve ok tuşlarına, Page Up, Page Down, Home ve End tuşlarına yanıt verir.
- **Okunabilir vurgular.** Uygulamanın tasarım sisteminin ana rengiyle çizdiği sözcükler ve simgeler, uygulamanın yüzeylerinde en az 4,5:1 karşıtlıkla okunan bir ton kullanır.

<!--i:eti-volume-->
## Kısmak, açmak

Nöroçeşitli insanlar tek bir ihtiyacı olan tek bir kitle değildir. Zor bir günde renkli küçük resimlerden oluşan bir duvarın yorduğu aynı beyin, başka bir gün güçlü duyusal uyaran arayabilir. Bu yüzden Lolly iki yönde de uyum sağlar ve bunu her zaman sen seçersin:

- <!--i:moon--> **Kısmak.** Reduce motion ve Hide colourful previews arayüzü simgelere, metne ve tek bir vurgu rengine indirir. DEHB'si olanlar, otistik insanlar ve yoğun, çeşitli görselleri taramakta zorlanan disleksik insanlar için gezinme sakindir. Bu sakin görünümde ihtiyacın olan hiçbir şey (favoriler, sabitleme, eylemler) eksilmez.
- <!--i:neurobeat--> **Açmak.** Neurospicy Modu bilinçli bir duyusal katmandır: Lolly'nin çalarken bestelediği odaklanma müziği, her birinin sesi ayrı ayarlanan ortam sesleri, bir görselleştirici ve arayüz ses efektleri. Zengin uyaranla daha iyi odaklananlar içindir. Varsayılan olarak kapalıdır ve sen istemeden asla çalmaz.
- <!--i:sliders--> **Sesin bir biçimi var.** Kimi insan ıslak, baloncuklu seslere, kimi de tıklamalara ve hışırtılara dayanamaz. Bu yüzden Ses anahtarının altındaki bir kaydırıcı bütün arayüz seslerini ikisi arasında taşır: Bouba ucunda yuvarlak damlalar ve bas, Kiki ucunda kuru tıklamalar ve metal, ortada çanlar. Her uç, diğer ucun seslerini dışarıda bırakır ve hiçbir arayüz sesinde insan sesi yoktur.
- <!--i:sliders--> **Ses ayrılabilir.** Duyulan her katmanın kendi anahtarı var, böylece "görseller sakin, ses zengin" de tersi de mümkün.

![Telefon genişliğindeki ekranda bir yardımcı araç kartı: favori, sabitleme ve bilgi düğmelerini koruyan sakin bir simge ve metin karosu](/t/url-shot?url=%2F%23%2Fu&width=430&height=900&dpi=192&waitMs=2400&scrollDepth=900&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D.gtile%7Bcontent-visibility%3Avisible%7D&format=svg&walker=1&cropSelector=.gtile--utility%5Bdata-tool-id%5D&dark=1&filename=incl-utility-card)

![Uygulamanın üstüne yerleşmiş Neurospicy oynatıcısı: parça adı, ses düğmesiyle oynatma denetimleri, ayrı bir efekt sesi ve Wind, Birdsong ve Crickets açılmış Atmosphere karıştırıcısı](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dplayer&width=1440&height=1700&dpi=192&waitMs=3200&css=%5Bdata-viz-canvas%5D%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-sec-head%3D%22atmosphere%22%5D%3Bwait%3A500&format=png&cropSelector=%23neuro-dock&dark=1&filename=incl-neuro-player)

![Uygulamanın üstünde açık görselleştirici; müziği tam hareketli bir alan olarak çiziyor, kendi oynatma ve ses denetimleri var](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dviz&width=1440&height=900&dpi=96&waitMs=2000&waitSelector=.audio-dock%5Bdata-demo-settled%5D&walker=1&format=svg&cropSelector=.audio-dock&css=.audio-dock%20*%7Bbackdrop-filter%3Anone%21important%7D&dark=1&filename=incl-neuro-viz)

<!--i:eti-globe-->
## Senin dilin

- <!--i:globe--> Lolly'nin arayüzü ve belgeleri 25'ten fazla dile çevrildi. **Dilleri pazar gelirine göre değil, kaç kişinin konuştuğuna göre öne alıyoruz**: Hintçe, Bengalce, Urduca ve Endonezce, Fransızca ve Almancayla aynı dalgalarda geldi.
- <!--i:convert--> Arapça gibi sağdan sola yazılan dillerde düzen de tamamen sağdan sola akar.
- <!--i:layers--> Diller birbirinin yerine geçmez. Endonezce ve Malayca ayrı kataloglardır, Geleneksel ve Basitleştirilmiş Çince ayrı kataloglardır. Dil bilgisi ilk çizimden önce ayarlanır, böylece Han karakterleri ve yedek yazı tipleri bir benzerine göre değil, senin diline göre doğru çizilir.
- <!--i:checklist--> Dil menüsü her dili kendi adı ve yazısıyla listeler ve konuşan sayısına göre sıralanabilir, böylece dilini bulmak için İngilizce adını bilmen gerekmez. Tarayıcının dili Lolly'ninkinden farklıysa ilk ziyaret karşılaması dil seçimi de sunar.

Yeni metinler diğer dillere bir sonraki çeviri turunda gelir. Son turdan sonra eklenen metinler o zamana kadar İngilizce kalır.

![Telefon genişliğindeki ekranda Arapça görünüm ayarları: sonradan aynalanmış değil, baştan sağdan sola bir düzen](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dappearance-section%26lang%3Dar&width=430&height=900&dpi=192&waitMs=2200&scrollDepth=950&css=.welcome-dialog%2C.personalize-nudge%2C.profile-appearance-sub%2C.profile-card--appearance%20.help-tip-host%2C%23default-view-pref%7Bdisplay%3Anone!important%7D&walker=1&format=svg&cropSelector=.profile-card--appearance&dark=1&filename=incl-profile-rtl)

<!--i:eti-users-->
## Kültürel kapsayıcılık

- <!--i:palette--> lolly.tools, Lolly'nin kendi demo tasarım sistemi olan [Lolly Demo](/info/lolly-demo.html) ile açılır; nötr Lolly Starter tek bir geçiş uzağındadır. Lolly'nin amacı, kendi kimliğinin, paletinin ve yazı tipinin birkaç dakikada bizimkinin yerini almasıdır.
- <!--i:pentool--> Yüklenen yazı tipleri ve Google yazı tipleri bütün yazı sistemlerinde doğru biçimlendirilir; böylece adlar, aksan işaretleri ve Latin dışı metinler eksik karakter kutuları veya yerine konmuş harfler olarak değil, doğru çizilmiş anahatlar olarak dışa aktarılır. Tamil, Etiyopya veya Süryani gibi Lolly'nin henüz yazı tipi olmayan yazıları PDF, EPS veya WMF'e sözcüklerin görseli olarak girer; durumları [1.2.0 sürüm notları](https://github.com/lolly-tools/lolly/releases/tag/v1.2.0) listeler.
- <!--i:sparkle--> Metnindeki emojiler, makinede hangisi varsa ondan değil, senin seçtiğin bir setten çizilir ve her setin kendi atfı vardır. Bir marka işlemi onları yeniden renklendirdiğinde ten tonları, bayraklar ve özel semboller varsayılan olarak kendi renklerini korur.
- <!--i:people--> Metinlerde kötü çevrilen deyimlerden ve tek bir kültüre özgü göndermelerden kaçınırız, çevirmenlere de içinde işaretleme parçası olmayan metinler gider.

<!--i:eti-monitor-->
## Lolly'nin çalışması için gerekenler

Web uygulamasının başlaması için WebGPU gerekir: HTTPS üzerinden bir WebGPU adaptörü ve aygıtı oluşturabilen bir tarayıcı. Bu, bazı eski cihazları ve tarayıcıları dışarıda bırakır; Lolly bir araç açmadan önce bu gereksinimi açıklar. Bildirim çalışan tarayıcıları listeler, nelerin kontrol edildiği ise [Desteklenen ortamlar](/info/supported-environments.html) sayfasında.

<!--i:eti-shield-check-->
## Etik taahhütler

- <!--i:lock--> **Mimariden gelen gizlilik.** İşin cihazında kalır, kodda izleyici veya analitik yoktur ve az sayıdaki ağ temas noktası [Gizlilik Politikası](/info/privacy.html) içinde listelenir. Erişilebilirlik ve dil tercihlerin kendi cihazında saklanır ve yalnızca kendi yaptığın bir yedeğe veya Sync kopyasına girer: bir insanın engeli veya dili asla telemetri değildir. Uygulama, dilinin çevirisini diğer bütün parçaları gibi kendi adresinden getirir.
- <!--i:server--> **Kuruluş sunucuları ayrıdır.** Bir kuruluşun üyeleri için çalıştırdığı Lolly Work sunucusu, kuruluşun bağladığı bir istemciden, kuruluşun belirlediği düzeyde, araç kimliği gibi etiketlerden oluşan kullanım olayları saklayabilir. Lolly'nin kendi uygulamaları bugün hiçbir olay göndermez ve bu olaylarda erişilebilirlik veya dil ayarları asla bulunmaz; bkz. [Telemetri ve panolar](/info/work-telemetry.html).
- <!--i:shieldcheck--> **Kaynak bilgisi.** Dışa aktarımlarda Content Credentials olabilir ve yapay zekâyla üretilen içerik böyle etiketlenir. İzleyiciler bir medyanın nasıl yapıldığını bilmeyi, üreticiler işlerinin kendilerine ait olduğunu kanıtlayan araçları hak eder. Bkz. [Yapay zekâya yaklaşımımız](/info/ai-stance.html).
- <!--i:check--> **Karanlık kalıplar yok.** Tercihler, sen seçene kadar kapalı duran sade anahtarlardır ve platform alışkanlıklarına (yerel kaydırma, tarayıcı kısayolları, standart iletişim kutuları) uyulur.
- <!--i:convert--> **Herkesin işine iyi gelir.** Bir aracı zor bir günde kullanılabilir yapan özellikler, onu diğer her gün daha hızlı yapar. Kuralları baştan belli araçlar, bir şablonun yapması gereken seçimlere dikkatini harcatmaz. Cihazda render etmek de kötü bir bağlantıda veya kısıtlı bir makinede çalışmanı sağlar. Bunu daha uzun olarak [Lolly'nin diğerleriyle karşılaştırması](/info/positioning.html) anlatır.

<!--i:eti-flask-->
## Testler bizi buna uymaya zorlar

Burada kapsayıcı tasarım, testleri olan bir politikadır. Motor, kabuklar ve topluluk araçları herkese açıktır, bu yüzden bu sayfadaki her iddia kaynak kodda kontrol edilebilir ve biri bozulduğunda testler derlemeyi durdurur:

- bütün erişilebilirlik özellikleri üstüne eklenir, yani hiçbiri açık değilken olağan deneyim değişmez;
- hiçbir tercihin stilleri araç tuvaline veya dışa aktarma aşamalarına ulaşmaz;
- uygulamanın tuttuğu iki tercih kopyası birbiriyle uyumlu kalır.

Bir uyarlama ile bir özellik çatıştığında özelliği yeniden tasarlarız. "Önizlemeleri gizle" ayarı yardımcı araç kartlarındaki eylemleri de gizlediğinde çözüm, eylemleri korumak oldu.

Lolly'de seni dışarıda bırakan bir şey varsa, eksik bir dil, bunaltıcı bir an veya fark etmeden koyduğumuz bir varsayım, bu bir hatadır. Bize yaz: [fitzy@suse.com](mailto:fitzy@suse.com).
