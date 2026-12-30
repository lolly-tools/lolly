# Tarayıcı uzantısı

Bir web sayfası başka bir web sitesinin piksellerini okuyamaz. Chromium tabanlı bir tarayıcıda (Chrome 111'den itibaren Chrome, Edge, Brave, Arc veya Opera), ücretsiz **Lolly URL Screenshot** uzantısı, Lolly web uygulamasının masaüstü uygulamasıyla aynı yakalama yöntemini kullanarak bir sayfanın ekran görüntüsünü almasını sağlar. Uzantı yüklüyken:

- **[Lolly URL Screenshot](/t/url-shot)**, hazırladığın sayfayı dosya olarak kaydeder;
- bir görsel yuvasına yapıştırılan web adresi, **Screenshot this page** ile o sayfanın ekran görüntüsüne dönüşebilir;
- [Lolly Design System Setup](/info/brand-studio.html) içindeki **Website** kaynağı, bir tasarım sistemi başlatmak için tek bir sayfayı okuyabilir.

Her isteği sen onaylarsın ve masaüstü uygulaması aynı işleri uzantı olmadan yapar.

<!--i:eti-checklist-->
## Yüklemeden önce

Uzantı olmadan da **Lolly URL Screenshot** açılır ve bir ekran görüntüsü hazırlayabilirsin. Aracın denetimlerinin üstündeki bir not neyin eksik olduğunu açıklar.

![Dosyaya yakalama işlemini çalıştıracak bir ana ortam olmadığında URL Screenshot aracında gösterilen, uzantıyı öneren not](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&cropSelector=%23capture-hint-notice&dark=1&filename=exp-url-shot-notice)

Her denetim uzantı olmadan çalışır: hedef URL, kaydırma derinliği, bekleme süresi, kırpma payları ve yeniden renklendirme. Yalnızca yakalama işlemi uzantı gerektirir.

![Lolly URL Screenshot denetimleri: hedef URL, kaydırma derinliği, bekleme süresi ve kırpma payları; hepsi uzantı yüklenmeden kullanılabilir](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot%3Furl%3Dhttps%3A%2F%2Flolly.tools%26scrollDepth%3D0.3%26waitMs%3D1200&width=1440&height=2200&dpi=192&waitMs=2400&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&walker=1&dark=1&filename=fq-url-shot-controls)

<!--i:eti-download-->
## Yükle

**Kendin yükle (geliştiriciler).** Uzantının kaynağı depoda, `shells/chrome-extension/` klasöründe. Paketleme adımı üretim paketini bu klasörden oluşturur. Bu paket `https://lolly.tools` adresindeki Lolly ile ve [eklediğin her çalışma alanı adresinde](#use-the-extension-with-your-own-lolly) çalışır.

1. `pnpm run pack:chrome-extension` komutunu çalıştır. Paketi `dist/chrome-extension/` içine oluşturur.
2. `chrome://extensions` adresini aç.
3. **Developer mode** seçeneğini aç (sağ üstte).
4. **Load unpacked** düğmesine tıkla ve `dist/chrome-extension/` klasörünü seç.
5. Lolly sekmesini yeniden yükle. Sayfa yüklendiğinde Lolly uzantıyı algılar ve "Get the extension" istemi kaybolur. **Lolly URL Screenshot** (Utilities altında) artık yakalamaları dosyaya kaydedebilir ve Lolly Batch modunda çalışır.

::: details Yerel geliştirme sunucusu veya kaynak klasörü için
Yerel geliştirme sunucusu için `pnpm run pack:chrome-extension:dev` komutunu çalıştır ve bunun yerine `dist/chrome-extension-dev` yükle. Bu paket `http://localhost:5173` adresini de kabul eder ve adında **Development** bulunur.

`shells/chrome-extension/` klasörünün kendisini yüklemek de PNG ekran görüntüleri için çalışır. O klasörde, paketleme adımının eklediği sayfa taraması yoktur. O klasörden gelen bir SVG şekiller değil, ekran görüntüsü içerir.
:::

<!--i:eti-link-->
## Uzantıyı kendi Lolly'nle kullan

Kuruluşun `https://brand.example.com` gibi bir adreste kendi Lolly'sini çalıştırıyorsa bu adresi bir kez ekle. Uzantının 0.6.0 veya daha yeni sürümü gerekir.

1. Kuruluşunun Lolly'sini bir sekmede aç.
2. Tarayıcının araç çubuğunda **Lolly URL Screenshot** düğmesine tıkla. **Lolly workspaces** sayfası, adres doldurulmuş olarak açılır.
3. **Add workspace** düğmesine bas. Chrome, uzantının o siteye erişip erişemeyeceğini sorar. **Allow**'u seç.
4. Lolly sekmesini yenile.

Adres birebir eşleşir: `https://brand.example.com` bir alt alan adını veya başka bir bağlantı noktasını kapsamaz. `https://` ile başlayan bir adres kullan. Düz `http://` yalnızca kendi bilgisayarındaki bir sunucuda çalışır, örneğin `http://localhost:8787`.

Bir adres eklemek o sitenin istek göndermesine izin verir. Her istekte onay penceresi yine açılır ve her biri için ayrıca **Approve once** gerekir. Bir adresin istek göndermesini durdurmak için aynı sayfada **Remove** düğmesine bas. Chrome'un o siteye verdiği erişim de aynı anda geri bırakılır.

<!--i:eti-user-check-->
## Lolly bir istekte bulunduğunda ne olur

![Lolly sekmesi tek bir sayfa ister ve uzantının onay penceresinde Approve once düğmesine basarsın. Bir arka plan sekmesi açılır, sayfayı okur ve kapanır. Ardından Lolly sekmesi sonucu alır.](/info/diagrams/concepts/extension-request.svg)

1. **Lolly ister.** Küçük bir betik Lolly'nin uzantıyı fark etmesini sağlar, böylece ek kurulum olmadan ekran görüntüsü alınabilir veya sayfa okunabilir.
2. **Sen onaylarsın.** Uzantı kendi **Approve page request** penceresini açar. İsteği yapan siteyi, ekran görüntüsü mü yoksa sayfa içeriği mi istediğini ve sayfanın adresini gösterir. **Approve once**'a basana kadar hiçbir şey okunmaz. **Cancel** veya pencereyi kapatmak isteği sonlandırır.
3. **Chrome her site için bir kez sorar.** Bir site için ilk isteği onayladığında Chrome da uzantının o siteye erişip erişemeyeceğini sorar. İzin verdiğinde Chrome bu erişimi korur, ama sonraki her istek yine kendi **Approve once** onayını ister.
4. **Sayfa arka plandaki bir sekmede okunur.** Uzantı hedef sayfayı arka plandaki bir sekmede açar, DevTools Protocol üzerinden yakalar (masaüstü uygulamasının kullandığı aynı `Page.captureScreenshot`), sekmeyi kapatır ve sonucu isteği yapan Lolly sekmesine verir.

::: details SVG yakalama nasıl çalışır
**SVG** için uzantı, ekranın resmini çekmek yerine sayfayı tarar. Uzantıyla gelen bir betik, arka plandaki sekmede sayfanın yerleşimini okur ve sayfayı şekillere ve anahat metne dönüştürür. Dosya her boyutta net, her parçası düzenlenebilir kalır. Sayfadaki görseller görsel kalır. Sayfanın tuval, video veya SVG'nin ifade edemediği bir efektle çizdiği her şey, aynı anın ekran görüntüsünden kopyalanır. Lolly sonucu o ekran görüntüsüyle karşılaştırır. İkisi çok farklıysa SVG onun yerine ekran görüntüsünü içerir.

Metni sayfanın kendi yazı tipiyle dış çizgilere dönüştürmek için uzantı, sayfanın yüklediği yazı tipi dosyalarını Lolly'ye verir. Chrome, bir yazı tipinin baytlarını uzantının okuyabileceği bir yerde tutmaz; bu yüzden uzantı, sayfadan her yazı tipini yeniden ister. Tarayıcın genellikle önbelleğinden yanıt verir ve sayfanın kendi güvenlik politikası bu istek için de geçerlidir.
:::

Bir onay tek bir isteği kapsar ve 30 saniye sonra sona erer. Aynı anda yalnızca bir istek bekleyebilir veya çalışabilir ve onaylanmış bir istek 55 saniye sonra durur. Lolly sayfası kapanır veya değişirse ya da hedef sayfa başka bir siteye geçerse istek iptal edilir.

::: warning Yakalamalar tarayıcı oturumunu kullanır
Sayfa, tarayıcı oturumunla yüklenir; bu yüzden oturum açtığın bir sayfa sonuçta özel bilgiler gösterebilir.
:::

Yakalama, tarayıcında ve ağında çalışır; bu yüzden `localhost` ve kurum içi siteler de çalışır. Yakalama sunucuya yüklenmez. Tek ağ trafiği, tarayıcının istediğin sayfayı ve SVG için o sayfanın yazı tipi dosyalarını ikinci kez yüklemesidir.

Yakalama çalışırken geçici sekmede kısa süreliğine *"…started debugging this browser"* bildirimi görebilirsin. Bildirim DevTools Protocol'den gelir ve çekim bittiğinde kaybolur.

<a id="reading-a-site-for-design-system-setup"></a>
<!--i:eti-globe-->
## Lolly Design System Setup için bir siteyi okuma

Lolly Design System Setup içindeki **Website** kaynağı, mevcut sitenden bir tasarım sistemi başlatır. Chromium tarayıcısında sayfayı uzantı okur. Masaüstü uygulamasında sayfayı uygulamanın kendisi getirir. Uzantısı olmayan bir tarayıcıda Website kartı sunulmaz.

- **Tek adres, tek sayfa.** Onayladıktan sonra uzantı, sayfayı aynı türde bir arka plan sekmesinde açar, render edilmiş işaretlemeyi, stil sayfası metnini ve birkaç simge ve logo görselini okur, ardından sekmeyi kapatır. Uzantı bağlantıları izlemez veya siteyi taramaz.
- **Başka yerde barındırılan stil sayfaları** (bir CDN veya yazı tipi hizmeti) da getirilir, çünkü sayfanın renklerini ve yazı tiplerini içerirler. Farklı kaynaklara yapılan istekler çerezlerin olmadan gider. Aynı kaynağa yapılan istekler, sayfanın yapacağı gibi çerezlerini kullanır.
- **Her şey sınırlıdır**: stil sayfası ve görsel sayısı ile bayt miktarı sınırlanır; böylece kötü amaçlı veya kısmen bozuk bir sayfa, takılıp kalmak yerine kısmi malzeme döndürür.
- **Ayrıştırma cihazında yapılır.** Baytlar doğrudan istekte bulunan Lolly sekmesine döner ve bu sekme onları renklere, yazı tiplerine ve logolara dönüştürür.

Bir adresi yapıştırmak yalnızca alanı doldurur. Okumayı başlatıp **Approve once** düğmesine basana kadar hiçbir şey okunmaz.

<!--i:eti-lock-->
## İzinler

Uzantının `manifest.json` dosyası dört izin ve her seferinde tek bir site için istediği site erişimini listeler. `minimum_chrome_version: 111` değerini belirler; güncel sürüm 0.6.0'dır.

| İzin | Ne işe yarar | Ne zaman verilir |
|---|---|---|
| `debugger` | Arka plandaki sekmeyi DevTools Protocol üzerinden yönetir; ekran görüntüsünü alır ve SVG için sayfayı tarar. | Kurulumda |
| `tabs` | Geçici arka plan sekmesini açar ve sonra kapatır; onayından bu yana Lolly sayfasının da hedef sayfanın da değişmediğini kontrol eder. | Kurulumda |
| `scripting` | Website kaynağı için, belirttiğin sitede tek sayfalık okuyucuyu çalıştırır ve uzantının eklediğin çalışma alanı adreslerinde Lolly'ye yanıt vermesini sağlar. | Kurulumda |
| `storage` | Açtığı sekmenin kimliğini yalnızca oturum deposuna not eder; böylece tarayıcı okuma sırasında uzantıyı askıya alsa bile sekme kapanır. Sonraki başlatmada temizlenir. Eklediğin çalışma alanı adreslerini de yalnızca bu cihazda saklar. | Kurulumda |
| `optional_host_permissions: ["http://*/*", "https://*/*"]` | Kurulumda verilmeyen site erişimi. **Approve once** düğmesine bastığında uzantı, Chrome'dan o istekteki tek siteye erişim ister. Çalışma alanı eklemek o adrese erişim ister. | O site için bir isteği ilk onayladığında veya o çalışma alanını ilk eklediğinde, Chrome sana sorduktan sonra |

Uzantı yalnızca onayladığın sayfayı okur. Gezinme verilerini okumaz veya göndermez.

<!--i:eti-help-->
## Sorun giderme

- **Hâlâ "Get the extension" yazısını mı görüyorsun?** Lolly sekmesini yenile.
- **Bu sitede hiçbir şey olmuyor mu?** Uzantı `https://lolly.tools` adresinde ve eklediğin çalışma alanı adreslerinde çalışır. Kendi sunucundaki bir Lolly için [adresini ekle](#use-the-extension-with-your-own-lolly), sonra sekmeyi yenile. Geliştirme paketi `http://localhost:5173` adresini de kabul eder.
- **Görüntü alınamıyor mu?** URL'nin erişilebilir olduğunu ve `http://` veya `https://` ile başladığını kontrol et. Bazı sayfalar otomatik görüntü almayı engeller. **Cancel** düğmesine bastıysan, onay penceresini kapattıysan veya 30 saniyeden uzun beklediysen yeniden başlat.
