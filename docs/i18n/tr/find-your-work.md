# İşini bul ve kurtar

Lolly işini, kullandığın tarayıcıda veya uygulamada saklar. Durumunu tabloda bul:

| Ne yaptın | Nereye bakmalısın |
|---|---|
| **Farklı kaydet** veya **Kaydet**'e bastın | [**Projeler**](#find-something-you-saved) |
| **İndir**'e bastın | [İndirilenler klasörün](#find-a-file-you-downloaded) ve **Varlıklar** |
| [Çalışırken kaydeden bir araçta](#which-tools-save-as-you-work) kaydetmedin | **Projeler** ve [**Geçmiş**](#go-back-to-an-earlier-version) |
| Başka bir araçta kaydetmedin | Çalıştığın sekme, sen onu kapatana kadar |
| Uygulamada sildin | [**Çöp kutusu**](#get-back-something-you-deleted), 30 gün boyunca |

::: figure find-your-work-places
Lolly işini nerede saklar
:::

[Sync](/info/sync.html) açıksa işlerin diğer cihazlarında da bulunur.

::: details Lolly Work'te paylaşılan işleri bul (isteğe bağlı)
Kuruluşunun Lolly'sinde oturum aç ve **Projeler → Ekip projeleri** bölümüne bak. Erişimin olan oturumları her cihazda görürsün. Oturum açmak kişisel işlerini geri getirmez.

Bir [kuruluş ortak çalışmasında](/info/collaborate.html#collabs-through-lolly-work-optional) çıkmadan önce **Saved to work** yazısını bekle. Paylaşılan bir proje görünmüyorsa doğru çalışma alanında olduğunu kontrol et, sonra işletmecisine erişimini sor. Tarayıcı verilerini temizlemek kuruluşun sunucusundaki kopyayı silmez.
:::

<!--i:eti-search-->
## Kaydettiğin bir şeyi bul

1. Aracın sol üstündeki **Ana sayfa** düğmesine bas.
2. **Projeler** sekmesini aç; telefonda bir klasör simgesidir.
3. Projenin klasörünü aç veya ekranın altındaki arama çubuğuna yaz.

Bir öğe yazdığın dosya adını, yazmadıysan aracının adını taşır. Öğeyi açmak bütün ayarlarını geri getirir.

Bir öğeyi bulamıyorsan:

- [Çöp kutusuna](#get-back-something-you-deleted) bak.
- Klasördeki arama o klasörü ve alt klasörlerini kapsar. Gerisine bakmak için **Tüm projelerde ara**'yı seç.
- Başka bir tarayıcı, gizli pencere veya başka bir cihaz boş başlar. [Sync](/info/sync.html) kullan veya [işini taşı](#move-your-work-to-another-device).
- Hangi hesabın ve çalışma alanının açık olduğunu kontrol et.

::: details Projeler ile çalışma

- **Klasörler.** Oturumları klasörlere, klasörleri başka klasörlere koy. Bir karoyu klasörün üstüne sürükle veya **Taşı…**'yı seç. Ardından çıkan ileti **Geri al** seçeneği sunar.
- Sağ üstteki kaydırıcılı düğme olan **Görüntüleme seçenekleri**'nde **Izgara**, **Kart** ve **Liste** var. Ada, eklenme tarihine, son değişikliğe, boyuta veya klasör içindeyken araca göre sırala.
- **Yeni varlık** seçiciyi açar. Kaydedilmiş bir şablonla başlamak için **Şablonlar**'ı seç.
- Masaüstünde **birkaçını seç**: karoları işaretle, çevrelerine bir kutu çiz veya Shift ile tıkla. Sonra **Seçimi oluştur**, **Taşı…**, **Yeni klasör** veya **Sil**'i seç.
- **Birlikte düzenle** iki ile sekiz arası oturumu yan yana açar. **Sayfa olarak düzenle** seçtiklerini toplu iş ızgarasında satırlar olarak açar.
- **Klasörü oluştur**, bir klasördeki ve alt klasörlerindeki bütün oturumları tek bir `.zip` olarak dışa aktarır.
- **Karo menüsünde** **Bağlantıyı paylaş**, **Yeniden adlandır**, **Çoğalt** ve **Taşı…** bulunur. Karoya sağ tıkla veya telefonda **•••**'ya bas. Bağlantı, cihazındaki görselleri içermez. Bkz. [İşini paylaş](/info/using.html#sharing-your-work).
- **Oturumları görüntüle** yalnızca bazı araçlarla yapılan işleri gösterir. Önce araçları galeride işaretle.

![Projeler'de Görüntüleme seçenekleri](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## Sekmeyi kapattıysan veya araçtan ayrıldıysan

- **Sekmeyi kapattın.** Kaydedilmemiş iş gitti; [çalışırken kaydeden araçlar](#which-tools-save-as-you-work) hariç. O işi **Projeler**'den aç.
- **Sayfayı yeniden yükledin.** Ayarların geri gelir. Çalışırken kaydetmeyen bir araçta cihazından eklediğin görseller ve dosyalar ile 150 karakterden uzun tek satırlık metinler kaybolur.
- **Uygulamada Ana sayfa'ya veya geri düğmesine bastın.** Lolly kaydedilmemiş düzenlemeleri sorar. **Save & leave** onları kaydeder, **Yine de çık** siler.

::: warning Sekmeyi kapatırken sorulmaz
Sekmeyi kapatmak, yeniden yüklemek ve tarayıcının kendi Geri düğmesi asla sormaz. Araçtan çıkmadan önce **Farklı kaydet**'e veya dışa aktarma panelindeki **Kaydet**'e bas.
:::

**Yanlışlıkla Yine de çık'ı seçtiysen** **Geçmiş** sayfasını aç, düzenlemeleri **Değişiklikler** altında bul ve **Kopya olarak aç**'a bas. Geçmiş, silinen düzenlemeleri 30 gün tutar; yalnızca çalışırken kaydeden araçlarda.

::: details Hangi araçlar çalışırken kaydeder
Web uygulamasında belge oluşturan her araç sen çalışırken kaydeder: örneğin Lolly Design, Lolly Chart, Metin ve QR Kodu. İlk değişikliğin işi **Projeler**'e ekler.

Şunlar çalışırken kaydetmez:

- Sansürle veya İmzalama gibi, getirdiğin bir dosya üzerinde çalışan araçlar. Lolly o dosyanın kopyasını asla tutmaz.
- Kayıt ve Lolly Screen Capture gibi kayıt yapan araçlar
- Geri Sayım gibi değiştirilecek bir şeyi olmayan araçlar
- masaüstü ve mobil uygulamalar
- başka biriyle canlı çalışırken bütün araçlar

Aracı ana ekrandan yeniden açmak yeni bir iş başlatır. Öncekini **Projeler**'den aç.

**3D ve Lolly Darkroom**, 3D model veya LUT gibi içine yüklediğin bir dosyayı saklamaz. Orijinalini sakla, çünkü araç o dosyayı yeniden ister.

**Sync açıkken** iş diğer cihazlarına gider. Önceki sürümleri, yapıldıkları cihazda kalır.

**İki sekmede** son kaydedilen kalır. Diğer iş, Geçmiş'te **Korumalı taslaklar** altındadır; **Taslağı kopya olarak aç** ile açılır.
:::

::: details Elle kaydetmen gereken durumlar
Düzenleme denetimlerinin yanındaki bir not neyi saklaman gerektiğini gösterir.

- **Dosyan üzerinde çalışan bir araç:** ayarlarını kaydet ve orijinal dosyayı sakla.
- **Kayıt aracı veya Kaydet düğmesi olmayan bir yardımcı araç:** çıkmadan önce sonucu kaydet veya indir.
- **Katıldığın özel bir ortak çalışma:** sende geçici bir kopya var. Oturum bitmeden kendi kopyanı kaydet. Belge ve geçmişi, seni davet eden kişide kalır.
:::

<!--i:eti-download-->
## İndirdiğin bir dosyayı bul

Tarayıcının indirilenler listesine bak. Tarayıcı, dosyayı nereye koyduğunu Lolly'ye söylemez.

Dosya görünmediyse araçtan çıkmadan önce **İndir**'in altındaki **İndirmeyi yeniden dene**'ye bas. Chrome, Edge ve diğer Chromium tarayıcılarında **Dosyayı kaydet…** bir klasör seçmeni sağlar.

Lolly ayrıca şunları tutar:

- **Dosyanın bir kopyası**, **Varlıklar** içindeki **Yüklemelerin** altında. Video veya 50 MB'tan büyük dosya için önce sorulur, zip kopyalanmaz. Kopyaları durdurmak için **Ayarlar → Tercihler → Render'ların** bölümünde **Oluşturduklarımı kitaplığıma kaydet** ayarını kapat.
- **Son 24 indirmenin ayarları**, **Projeler** içindeki **Son dışa aktarımlar** altında. Cihazındaki görseller ve dosyalar dahil değildir.

::: details Masaüstü ve mobil uygulamalarda

- **Masaüstü:** dosyalar **İndirilenler** klasöründeki **Lolly** klasörüne gider. **İndir**'in altındaki **Klasörde göster**'e bas ya da **Window** veya **Dışa aktarımlar** menüsünden **Open Exports Folder**'ı seç. Aynı adlı ikinci dosya "ad (1)" olarak kaydedilir.
- **iPhone ve iPad:** görseller ve videolar **Fotoğraflar**'a gider. Her dosya **Dosyalar** uygulamasında, **Lolly** altında da bulunur. Lolly, Fotoğraflar'a ekleyebilir ama arşivini okuyamaz. Diğer dosyalar için veya izin yoksa paylaşım sayfası açılır. İzni değiştirmek için cihazında **Ayarlar → Uygulamalar → Lolly → Fotoğraflar** bölümünü aç.
- **Android:** paylaşım menüsü açılır. Dosyanın nereye gideceğini seç.

iPhone, iPad ve Android'de yeni dosya, aynı adlı önceki dosyanın yerini alır.
:::

<!--i:eti-history-->
## Önceki bir sürüme geri dön

[Çalışırken kaydeden araçlarda](#which-tools-save-as-you-work):

1. **Geri al** ve **Yinele**'nin yanındaki saatli düğme olan **Geçmiş**'e bas. Telefonda önce **•••**'ya bas.
2. Sürümü tarih ve saatine göre bul.
3. **Kopya olarak aç**'a bas. Kopya **Projeler**'dedir, açık olan işin aynı kalır.

Bir sürümü saklamak için **Name version**'a bas, bir ad yaz ve **Keep milestone**'a bas.

Her araçta **Geri al**, araçtan çıkana veya sayfayı yenileyene kadar son 100 değişikliğinde geriye gider. Sync açıkken [**Önceki bir kopyayı geri yükle**](/info/sync.html#how-sync-keeps-your-work-safe), cihazdaki her şeyi daha önceki bir güne döndürür.

::: details Geçmiş paneli ve Geçmiş sayfası
**Panel.** Lolly Design'da **Geçmiş** üst çubuktadır. **Geri al** düğmesi olmayan araçlarda **Ana sayfa**'nın yanındadır.

- **Otomatik kontrol noktası** satırları sen çalışırken alınır. **Kaydedilmiş sürüm** satırları kaydettiğin anlardır.
- **Korumalı taslaklar** kontrol noktaları arasındaki son düzenlemelerini tutar.
- **Lolly Compare** ve **Varlıkları kontrol et** bir sürüm seçmene yardımcı olur.
- **Bu cihazdaki tüm geçmiş** yaptığın her şeyi gösterir.

**Sayfa.** Web uygulamasında ana ekranın sağ üstündeki saatli düğmeye bas veya `#/history` adresini aç.

- **Son**, yaptıklarını **Devam et** düğmesiyle listeler.
- **Değişiklikler**'de kontrol noktaları, indirmeler ve Convert sonuçları bulunur. Bir indirmede **Reopen settings** vardır.
- **Milestones**'ta adlandırılmış sürümler bulunur.

Masaüstü ve mobil uygulamalarda saatli düğme, son kayıtlı oturumlarını ve dışa aktarımlarını gösteren **Son çalışman** sayfasını açar.

**Sürümler ne kadar saklanır.** Lolly son bir saat için dakikada bir, son gün için saatte bir, 30 gün boyunca günde bir, sonrasında haftada bir otomatik kontrol noktası tutar. Kaydedilmiş ve adlandırılmış sürümlerin hepsi kalır. Bir işi silmek sürümlerini **Çöp kutusu**'na taşır.

Geçmiş dolduğunda Lolly önce 30 gündür açmadığın işlerin en eski otomatik kontrol noktalarını siler. Kaydettiğin iş yine güncel iş olarak kalır; o kaydı sürüm olarak tutamadıysa Geçmiş bir not gösterir.
:::

<!--i:eti-folder-move-->
## İşini başka bir cihaza taşı

| Yapmak istediğin | Kullan |
|---|---|
| Cihazlarını aynı tutmak | [Sync](/info/sync.html) |
| Her şeyi bir kez taşımak | Aşağıdaki **Verilerimi dışa aktar** |
| Tek bir tasarım veya proje göndermek | [Bir .lolly dosyası](/info/using.html#the-lolly-file) |

1. Eski cihazda **Ayarlar → Tercihler → Depolama** bölümünü aç ve **Başka bir cihaza taşı** altındaki **Verilerimi dışa aktar**'a bas. Tek bir `.zip` dosyası alırsın.
2. Dosyayı yeni cihaza kopyala.
3. Yeni cihazda aynı yerdeki **Veri içe aktar…**'a bas, dosyayı seç ve **İçe aktar**'a bas.

İçe aktarmak hiçbir şeyi silmez. İki cihazda da olan bir öğenin en son kaydedileni kalır. Yeni cihazdaki bilgilerin kalır, boş olanlar doldurulur.

::: details Yedek dosyasında neler var

- **Dosyada olanlar:** profilin, klasörler, Çöp kutusu, şablonlar ve favoriler; kaydedilmiş oturumlar; yüklenen görseller, yazı tipleri ve logolar; indirmelerinin kopyaları; tasarım sistemleri; tercihler; Convert sonuçları ve web uygulamasındaki sürüm geçmişi.
- **Dosyada olmayanlar:** oturum açma bilgileri, anahtarlar, Sync parola ifadesi, son indirmelerin listesi, çevrimdışı indirmeler ve yapay zekâ modelleri.
- **Sürüm geçmişi** yalnızca bu dosyadadır, Sync'te veya `.lolly` dosyasında bulunmaz. Geçmiş çok büyükse en eski otomatik kontrol noktaları dışarıda kalır ve dışa aktarma kaç tane olduğunu gösterir.
- **Sync kopyası** da **Veri içe aktar…** ile açılır. Şifreli bir kopya parola ifadeni ister.
- **Export my data & render everything**, her kayıtlı oturumun bitmiş dosya hâlini içeren ikinci bir zip ekler.
- **Terminal uygulamasının** kendi yedek formatı vardır, diğer uygulamalar onu okuyamaz.

Formatın tamamı [Veri aktarımı](/info/data-transfer.html) sayfasında.
:::

<!--i:eti-globe-->
## Tarayıcı verilerini temizlersen

::: warning Bu sitenin verilerini temizlemek işini siler
Lolly işini geri getiremez. Önce **Ayarlar → Tercihler → Depolama** bölümünde **Verilerimi dışa aktar**'a bas ve dosyayı başka bir yerde sakla.
:::

Kaydedilmiş işler, görseller, yazı tipleri, tasarım sistemleri, sürüm geçmişi ve çevrimdışı indirmeler gider. İndirdiğin dosyalar, **Verilerimi dışa aktar** dosyası, [Sync](/info/sync.html) kopyası ve paylaştığın bağlantılar sende kalır.

![Telefonda Ayarlar'ın Depolama bölümü](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

Depolama'nın en altındaki **Tüm verilerimi temizle** bir kelime yazmanı ister ve Sync'i kapatır. Sonra aynı şeyleri profilin, ayarların, Çöp kutusu, Convert sonuçları ve yapay zekâ modelleriyle birlikte tarayıcıdan siler.

**Yer azaldığında** tarayıcı Lolly'nin depolamasını kendiliğinden temizleyebilir. Tarayıcıdan işini saklamasını istemek için **Ayarlar → Tercihler → Çevrimdışı kullanılabilir** bölümünü aç ve **İndirmeleri koru**'ya bas. Orada **Korumalı** yazısını görüyorsan tarayıcı kabul etmiştir. Görmüyorsan yakın tarihli bir dışa aktarım sakla.

Web tarayıcısını temizlemek masaüstü ve mobil uygulamalara dokunmaz. Yer açan düğmeler [Ayarlar](/info/dashboard.html#storage) sayfasında.

::: details Masaüstü ve mobil uygulamalar kayıtlı oturumları nerede tutar
Bir `saved-state` klasöründe, her kayıtlı oturum için bir dosya vardır:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/` veya `$XDG_DATA_HOME` altındaki aynı yol
- iPhone, iPad ve Android: uygulamanın kendi depolaması; Dosyalar uygulaması burayı göstermez

Oturumların görselleri `saved-state/previews/` içindedir. Yüklenen görseller ve tasarım sistemleri uygulamanın iç depolamasındadır. Terminal uygulaması ve komut satırı [aynı klasörü okur](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Sildiğin bir şeyi geri al

Silmenin ardından çıkan iletide **Geri al**'a bas. Daha sonra, 30 gün içinde:

1. **Çöp kutusu**'nu **Projeler**'de, **Varlıklar → Yüklemelerin** içinde veya **Ayarlar → Tercihler → Depolama** bölümünde aç.
2. Öğenin yanındaki **Geri yükle**'ye bas. Öğe kendi klasörüne döner.

Kaydedilmiş oturumlar, klasörler, yüklemeler ve yazı tipleri Çöp kutusuna gider; oturum orada sürüm geçmişini korur. **Kalıcı olarak sil** ve **Çöp kutusunu boşalt** öğeleri tamamen siler.

::: warning Bazı silmeler anında olur
Tasarım sistemi, logo veya profil fotoğrafı Çöp kutusuna gitmez. Komut satırı ve terminal uygulaması da anında siler.
:::

Çöp kutusunda olmayanları bir **Verilerimi dışa aktar** dosyası veya Sync'teki **Önceki bir kopyayı geri yükle** geri getirebilir.
