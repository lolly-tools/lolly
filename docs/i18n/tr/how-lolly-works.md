# Lolly nasıl çalışır

Bir Lolly aracında tek bir dosya türünün kuralları vardır: düzen, yazı, renkler ve başkalarının hangi kısımları değiştirebileceği. Sen, bir meslektaşın, bir betik veya bir yapay zekâ ajanı alanları doldurur ve her dosya bu kurallara uyar.

<!--i:eti-repeat-->
## Tek araç, senin kuralların, çok sayıda dosya

Aracı bir kez kur. Sonra tek bir karttan on iki dilde satırlarla dolu bir e-tabloya kadar her dosya aynı yazı tipini, rengi ve boşlukları alır.

![Wordmark aracı; metin kutusuna Form yazılmış, denetimlerin yanında bitmiş pembe yazı logosu](/info/shots/aud-rules-in-the-tool.svg)

Yüzüncü dosyayı hazırlayan kişi yalnızca metni yazar, bu yüzden kontrol edilecek şey de azalır.

<!--i:eti-users-->
## Aracı kimler kullanır

Bir kuruluştaki üç rol, tek bir kampanya kartı üzerinde çalışır.

![Tasarımcı kuralları bir araçta bir kez belirler; geliştirici onu bir betikten çalıştırır ve herkes alanlarını doldurabilir; her iki yol da bitmiş dosyalar üretir](/info/diagrams/concepts/asset-relay.svg)

::: timeline
- <!--i:pentool--> **Kuralları bir tasarımcı koyar.** Kartı Lolly Design'da markanın yazı tipi ve renkleriyle düzenler, sonra hangi alanların açık kalacağını seçer. Bunu bir kez yapar.
- <!--i:code--> **Bir geliştirici aracı büyütür.** Aynı araç, komut satırı üzerinden her gece çalışan bir betikte kullanılır. Her sabah yeni bir grafik veya yeni bir dil sürümü hazırdır.
- <!--i:people--> **Herkes doldurabilir.** Uçaktaki bir satış temsilcisi, ağ bağlantısı ve tasarım eğitimi olmadan aracı açar ve yarınki toplantının kartını hazırlar.
:::

Geliştiricinin güncel grafiği, bir veri dizesi ve birkaç ayarla oluşturulmuş, bunun gibi bir render'dır:

![Başlıklı bir yığılmış alan grafiği; soğuk tonlarda üç seri, eksenler, açıklama ve başlık](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3FchartType%3Darea%26stackMode%3Dstacked%26palette%3Dcool%26heading%3DProduct%2520mix%2520by%2520quarter%26full&width=1440&height=900&dpi=192&waitMs=2600&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-lifecycle-chart)

<!--i:eti-train-->
## Dosyaya giden dört yol

Her yol, aynı araç üzerinde aynı motoru çalıştırır; bu yüzden bir betiğin ürettiği dosya, uygulamada önizlediğin dosyayla eşleşir.

Aşağıdaki her kontrol, `tool.json` içinde bildirilen bir girdiden üretildi. Sen manifest satırını yazarsın, host bileşeni çizer ve aynı model hem CLI'yi hem URL'yi yönlendirir.

- <!--i:people--> **Uygulamada, teker teker.** Bir araç aç, alanları doldur ve **Dışa aktar** düğmesine bas. [İlk dosyanı oluştur](/info/make-something.html) bunu adım adım gösterir.
- <!--i:layers--> **Uygulamada, toplu hâlde.** [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) (`#/batch`) yapıştırılan veya içe aktarılan bir tabloyu alır ve satır başına bir dosya render eder.
- <!--i:cpu--> **Bir betikten veya yapay zekâ ajanından.** [CLI](/info/cli.html) bir aracı arayüzsüz çalıştırır, [MCP sunucusu](/info/mcp.html) ise bir ajanın araçları bulup çalıştırmasını sağlar. Bir aracın bağlantısı girdilerini de içerir.
- <!--i:server--> **Kuruluşunun sunucusu üzerinden.** [Lolly Work](/info/organisation.html), kuruluşunun oturum açma ve araç politikası altında sunucuda render eder, sürdürebileceği işleri saklar ve çıktıyı indirme veya onaylı teslimat için tutar.

Bir işin hangi yolu kullanabileceği, aracın biçimlerine ve çalıştığı ortamın yeteneklerine bağlıdır. Bazı biçimler tarayıcı gerektirir; bu yüzden komut satırı bunları bir tarayıcı katmanına aktarır. [CLI ile render et](/info/cli-rendering.html), hangi biçimin nerede render edildiğini listeler.

<!--i:eti-monitor-->
## Ne nerede çalışır

Üretme, düzenleme ve dışa aktarma, hesap olmadan cihazında çalışır. Sync veya bağlı bir hizmete dosya gönderme gibi sunucu gerektiren bir özellik, yalnızca o özelliği kullandığında bağlanır. Lolly Work ile paylaşılan projeler, ekiple canlı düzenleme, onaylar ve sunucu işleri kuruluşunun sunucusunu kullanır. [Ne nerede çalışır](/info/compare.html#what-runs-where), iki bölümü yan yana gösterir.

<!--i:eti-graduation-cap-->
## Sırada okunacaklar

- Hemen denemek için [İlk dosyanı oluştur](/info/make-something.html).
- Kendi tasarım sistemini eklemek için [Başla](/info/quickstart.html).
- Komut satırı, bağlantılar ve ajanlar için [Otomatikleştir](/info/builders.html).
- Katkıda bulunanlar için [Lolly mimarisi](/info/overview.html): motor, kabuklar ve bunları bir arada tutan kurallar.
