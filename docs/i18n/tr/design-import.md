# Bir tasarım içe aktar

Figma, Penpot, Illustrator, InDesign, Photoshop veya Affinity dosyasını Lolly Design'da aç; metnini, şekillerini ve görsellerini düzenle. Dosya cihazında okunur, hiçbir şey yüklenmez.

::: steps
- <!--i:eti-lolly--> **İçe aktarıcıyı aç** [Lolly Design](/#/tool/design)'da **Lolly menüsünü** aç ve **Bir tasarım içe aktar**'ı seç.
- <!--i:eti-layers--> **Nasıl geleceğini seç** **Şu şekilde içe aktar** altında tahtayı değiştir, çizim tahtaları ekle veya video yap.
- <!--i:eti-upload--> **Dosyayı seç** Her katman düzenleyebileceğin bir kutu olur.
- <!--i:eti-eye--> **Karşılaştır** Yazı tiplerini ve renkleri orijinaliyle kontrol et.
:::

![Lolly Design; tuvalde bir afiş, araç rayının üstünde Lolly menüsü](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Dosyanın nasıl geleceğini seç

| Şu şekilde içe aktar | Ne elde edersin |
|---|---|
| **Tahtayı değiştir** | Dosyanın boyutunda tek sayfa. Uzun bir PDF veya sunum hangi sayfayı istediğini sorar. |
| **Pano olarak** | Her sayfa veya slayt bir çizim tahtası olur |
| **Zamanlanmış sahneler olarak** | Her sayfa zaman çizelgesinde bir sahne olur |

<!--i:eti-image-upload-->
## Her uygulamadan neler gelir

| Uygulama | Dosya | Neler gelir |
|---|---|---|
| **Figma** | `.fig`, *File → Save local copy* ile | Düzenlenebilir katmanlar; Figma hesabı veya eklentisi gerekmez |
| **Penpot** | `.penpot` veya `.zip` | Tahtalar, katmanlar, sayfalar ve gruplar. `.penpot` dosyası [yerleşimlerini](#penpot-layouts-kept-or-fixed) de korur. |
| **Illustrator** | *PDF-compatible* olarak kaydedilmiş `.ai` veya `.pdf` | Vektör çizimler, metin ve görseller |
| **InDesign** | `.idml` ya da [önizleme](#indesign-files) olarak `.indd` ve `.indt` | Kenar boşluklarıyla birlikte her karşılıklı sayfa |
| **Photoshop** | `.psd` veya `.psb` | Metin, şekiller ve yollar. [Diğer katmanlar](#photoshop-files) görsele dönüşür. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` veya `.aftemplate` | [Çizim tahtaları, şekiller, metin ve görseller](#affinity-files) |
| **PowerPoint** | `.pptx` | Tek slayt veya hepsi. [Bir sunumu yeniden markala](/info/rebrand.html) görünümü de değiştirir. |
| **AutoCAD ve CAD uygulamaları** | `.dxf` | Gruplar hâlinde [çizgiler, eğriler ve metin](#dxf-drawings-and-floor-plans) |
| **Diğer tasarım uygulamaları** | `.svg` | Şekiller, metin ve görseller. Figma'da dışa aktarmadan önce *Outline text* işaretini kaldır. |

::: details Premiere, Final Cut ve Bannerbear dosyaları
- **Premiere** ve Final Cut Pro 7: bir `.xml` dosyası ya da Lolly'nin XML ve medya ZIP'i. [Premiere XML aktarımı](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO ve Final Cut Pro X**: bir `.edl`, `.otio` veya `.fcpxml` dosyası (1.8 ile 1.11 arası). [EDL, OpenTimelineIO ve FCPXML aktarımı](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: `.json` olarak bir V5 görsel şablonu. [Bannerbear şablonları](#bannerbear-templates)

Zaman çizelgesi dosyaları için **Tahtayı değiştir**'i seç. Klipler zaman çizelgesinde açılır ve içe aktarma raporu uygulanmayanları listeler. Lolly'nin açtığı diğer bütün dosyalar [Formatlar](/info/formats.html#bringing-files-in) sayfasında.
:::

Elinde dosya yok mu? Bu tasarımlardan birini aç.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## Katmanlara ne olur

- **Metin** boyutu, kalınlığı, hizalaması ve renkleriyle metin olarak kalır.
- **Dikdörtgenler, daireler ve haplar** dolgu, opaklık ve dönüşleriyle şekil olarak kalır.
- **Görseller** cihazındaki **Görsellerim**'e gider.
- Gradyanlı veya karışımlı **karmaşık çizimler**, görünümünü koruyan bir görsele dönüşür.

Paylaşmadan önce sonucu orijinaliyle karşılaştır. Kırpılmış metin, eksik yazı tipleri ve CMYK renkler farklı görünebilir.

<!--i:eti-palette-->
## Tasarım sistemindeki yazı tipleri ve renkler

Sende olmayan bir yazı tipi, tasarım sistemindeki bir yazı tipiyle değişir. Bir bildirim her değişikliği listeler ve bir **Marka yazı tipleri ekle** düğmesi gösterir. Şirketinin yazı tipini korumak için içe aktarmadan önce onu [Lolly Design System Setup](/info/brand-studio.html) içindeki **Tür** odasına ekle. İçe aktarılan renkler, sen paletinden başkalarını seçene kadar olduğu gibi kalır.

<!--i:eti-info-->
## Uygulamalara göre notlar

::: details Penpot yerleşimleri: korunanlar ve sabitlenenler
Bir `.penpot` dosyası flex ve grid yerleşimlerini, iç içe grupları, adlandırılmış sayfaları, opaklığı ve karışım modlarını korur. Denetimleri [Lolly Design'da yerleşim](/info/design-layout.html) sayfası açıklar. Maskeli, gölgeli veya bulanık bir grup, görünümünün korunabildiği yerde görsele dönüşür; desteklenmeyen bir birleşim hata gösterir.

Penpot'un eski ZIP dışa aktarımında her sayfa bir SVG'dir, bu yüzden her katmanın konumu sabittir. İçe aktarmadan sonraki ileti kaç yerleşimin sabitlendiğini söyler. SVG olarak dışa aktarılan tek bir tahta da aynı şekilde, iletisiz içe aktarılır.
:::

::: details InDesign dosyaları
**`.indd` ve `.indt` içe aktarma bir önizlemedir.** Aralıklar, stiller ve efektler InDesign'dakinden farklı olabilir; uyarılar içe aktarma raporunda listelenir. Sonuç önemliyse InDesign'dan bir `.idml` dosyası dışa aktar (*File → Export → InDesign Markup*) ve onu içe aktar.

Lolly dosyayı InDesign olmadan cihazında dönüştürür. InDesign 2.0 ve sonrasının dosyaları açılır; sınır uygulamada 100 MB, terminalde 128 MB'tır. Dönüştürmeyi iptal edebilirsin.

- **Korunanlar:** paragraf ve karakter stilleri, ana sayfa öğeleri, tablolar, listeler, dolgular, konturlar, yuvarlatılmış köşeler, opaklık ve karışım modları.
- **Yaklaşık aktarılanlar:** iki yana yaslı metin sola hizalanır. Birkaç boyutu veya yazı tipi olan bir çerçeve en sık kullanılanı alır. Gradyan ilk rengini kullanır. Birkaç çerçeveden akan metnin tamamı ilk çerçevede olur. Birleştirilmiş hücreler iç kenarlıklarını kaybeder ve yuvarlak dışındaki köşe biçimleri yuvarlak çizilir.
- **Dışarıda kalanlar:** paragraf öncesi ve sonrası boşluk, girintiler, tümü büyük harf, küçük büyük harf, üst simge, alt simge, yatay ölçek, eğiklik, metin kaydırma, gölgeler, diğer efektler, çerçevede dikey hizalama, tablo stilleri ve metne bağlı nesneler. Rapor her birini sayar.
- **Eksik fotoğraf:** Gezgin'de adını seç, Denetçi'de **Görseli ayarla**'ya bas ve orijinali yükle.

Terminalde `lolly adobe indd document.indd --output=document.idml` bir dosyayı dönüştürür, `lolly adobe idml document.indd` ise bütün karşılıklı sayfaları listeler. Dönüştürücü örnek dosyalara bakılarak yazıldı. [Kaynak ve uyarılar](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Photoshop dosyaları
Lolly 8, 16 ve 32 bit RGB, gri tonlamalı, CMYK ve Lab belgeleri açar ve 8 bit olarak gösterir. Lolly'nin okuyamadığı metinler, efektler ve akıllı nesneler görsele veya yaklaşık karşılığına dönüşür. Photoshop ile birebir uyum doğrulanmadı, bu yüzden sonucu karşılaştır.

Terminalde bir dosyayı incele, dokunulmamış bir kopya sakla veya bir Lolly Design belgesi oluştur:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

Son komut her görsel katmanını `media` içine PNG olarak yazar, böylece `lolly package design.json --asset-dir=media` bir `.lolly` dosyası oluşturabilir. [Lolly Darkroom](/info/darkroom.html) da renk düzenlemek için Photoshop ve GIMP katmanlarını açar.
:::

::: details Affinity dosyaları
Affinity 1, 2 ve 3 dosyaları, Affinity olmadan cihazında açılır.

- **Korunanlar:** çizim tahtaları (veya sayfalar), gruplar ve adları, opaklık, yaygın karışım modları, dikdörtgenler, noktaları düzenlenebilir eğriler, düz ve gradyanlı dolgular, konturlar, gölgeler, metin stilleri, tablolar ve görseller.
- **Dışarıda kalan veya yaklaşık aktarılanlar:** kabartma, bulanıklık, parıltı ve diğer efektler, ayarlamalar, canlı filtreler, maskeler, ana sayfalar, eğrinin içindeki veya dışındaki konturlar ve CMYK görsellerin renk profili. İçe aktarma raporu her birini sayısıyla listeler.
- **Metin** yeniden yerleştirilir, bu yüzden satır sonları kayabilir. Eksik bir yazı tipi en yakın olanla değişir.

Affinity dosya formatını yayımlamaz. Okuyucu, herkese açık bir açıklamadan yapay zekâ yardımıyla yazıldı ve Affinity'de kontrol edilmedi. Katmanlar okunamazsa dosya bir notla birlikte tek bir görsel olarak açılır. Sonuç önemliyse Affinity'den SVG veya PDF dışa aktar.

Bir dosya en fazla 96 MB olabilir ve çözüldüğünde 32 milyon pikseli geçemez. Varlık kitaplıkları, fırçalar ve stiller açılmaz. Terminalde `lolly affinity file.afdesign` ayrıntıları yazar, `--preview=preview.png` önizlemeyi ve `--output=design.json` katmanları kaydeder. [Kaynak ve köken](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details DXF çizimleri ve kat planları
AutoCAD R12 ile 2018 arasındaki sürümlerin kaydettiği ASCII ve ikili dosyalar açılır. Her DXF katmanı bir grup, her metin parçası bir metin kutusu olur. Çizim, uzun kenarı yaklaşık 2.400 piksel olacak şekilde ölçeklenir. İçe aktarma raporu gerçek ölçeği "one pixel is N mm" olarak verir. Birimi olmayan bir dosya milimetre olarak okunur.

- **Dışarıda kalan ve raporda sayılanlar:** dış referanslar (XREF), kağıt uzayı düzenleri, görünüm pencereleri, kapalı veya dondurulmuş katmanlar, taramalar, katılar, kılavuz çizgileri ve görseller. Dış referansı ayrı bir dosya olarak aç.
- **Yazı tipleri:** Lolly SHX yazı tiplerini çizemez, bu yüzden o metin varsayılan yazı tipini kullanır.
- **Sınırlar:** 32 MB, 2 milyon grup kodu, 250.000 varlık, 10.000 blok ve 2.000 Lolly Design katmanı. Bloklar sekiz düzeye kadar açılır.

Terminalde `lolly dxf plan.dxf` raporu yazar. `--output=plan.svg` bir önizleme, `--output=plan.json` kutuları kaydeder ve `--layers=WALLS,DOORS` yalnızca o katmanları tutar.
:::

::: details Bannerbear şablonları
V5 şablonunun JSON dosyasını indir veya [`lw render-api inventory`](/info/work-move-from-render-api.html) her birinin bir kopyasını saklasın. Dosyayı burada aç ya da `lolly import template.json` çalıştır.

- **Korunanlar:** konum, boyut, dönüş ve opaklıklarıyla metin, dikdörtgenler, daireler ve görsel çerçeveleri. Katman adları kimlik olur, böylece eski istekler aynı adları kullanabilir.
- **Yaklaşık aktarılanlar:** bir SVG şekli, çizimi koyabileceğin düz bir kutu olur.
- **Listelenen ama dışarıda kalanlar:** görseller ve yazı tipleri listelenir, indirilmez. QR kodları, barkodlar, puanlamalar, Lottie, ses dalgaları, animasyonlu arka planlar, gruplar, gizli katmanlar ve sabit kutusu olmayan katmanlar dışarıda kalır.

Bu içe aktarma Bannerbear'ın herkese açık belgelerine göre yazıldı ve gerçek bir hesapla denenmedi. Sonucu şablonun önizlemesiyle karşılaştır. Bannerbear V2 ve Placid yalnızca alan adlarını ve bir önizleme verir, bu yüzden o şablonları gözle yeniden kur.
:::

<!--i:eti-film-->
## Videoya çevir

**Zamanlanmış sahneler olarak**'ı seç ya da dosyayı galeriye bırakıp **Karelerinden bir video yap**'a bas. Her çerçeve, tahta veya sayfa sırayla bir klip olur. Klipleri kırp, müzik veya seslendirme ekle, sonra MP4, WebM, GIF veya APNG dışa aktar. [Sekans düzenleyici](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Devam et

- [Tasarımı kurallarıyla paylaş](/info/create-a-tool.html): metni ve görselleri başkaları değiştirsin.
- [Koreografi](/info/animating.html#choreograph-one-click-a-whole-motion-arc): içe aktarılan bir sayfanın katmanlarını canlandır.
- [Çok sayıda sürüm yap](/info/batch.html#make-many-versions-of-one-design): bir e-tablonun her satırı için bitmiş bir dosya.
- [Dosya dışa aktar](/info/exporting.html#word-opendocument-and-indesign): baskı, web ve InDesign IDML.
- [Tasarım belirteçleri](/info/design-tokens.html): renklerini Penpot veya Tokens Studio'dan getir.

<!--i:eti-shield-check-->
## Sınırlar ve güvenlik

- Bir dosya en fazla 100 MB, bir Lolly Design belgesi en fazla 20.000 katman ve 256 sayfa olabilir.
- SVG çizimleri 2.000 öğede durur. Lolly bir uyarı gösterir ve gerisini almaz.
- Lolly her SVG'den betikleri, olay işleyicilerini ve yabancı nesneleri siler, böylece dosyadaki hiçbir kod çalışmaz.
