# Başla

Hazır bir tasarımı aç, metnini değiştir ve kendininkini dışa aktar. Hesap gerekmez.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Daha fazla örnek](/info/examples.html) · [Adım adım ilk dosyanı oluştur](/info/make-something.html) · [Lolly nedir?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Markanı ekle

lolly.tools, örnek bir tasarım sistemi olan [Lolly Demo](/info/lolly-demo.html) ile açılır. Kendi sistemini kur; bütün araçlar senin renklerini, yazı tiplerini ve logonu kullansın.

![Yeni bir tasarım sisteminde Lolly Design System Setup'ın Colours odası: bir canlı renk çipi, bir alan ve ilk kararın tamamı](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

[Lolly Design System Setup](/#/start)'ı aç ve elindekiyle başla:

- <!--i:palette--> **Tek bir renk.** Ana rengini seç. Lolly o renkten, açık ve koyu görünümleri olan bir palet çıkarır.
- <!--i:upload--> **Bir token dosyası.** **Şuradan ekle…**, Penpot veya Tokens Studio'dan gelen token dosyasını, bir SVG'yi veya bir `LollyBrand` paketini alır.
- <!--i:pentool--> **Hazır bir tasarım.** Lolly Design'da **Bir tasarım içe aktar**'ı seç ve bir [Figma, Penpot, Illustrator, InDesign veya PowerPoint dosyası](/info/design-import.html#what-comes-in-from-each-app) aç.
- <!--i:document--> **Marka kılavuzu.** [Marka kılavuzundan tasarım sistemine](/info/onboard-a-brand.html) sayfası bütün bir kimliği ele alır.

Tek renkten sonra durabilirsin. [Lolly Design System Setup](/info/brand-studio.html) her odayı açıklar.

::: details Bir tasarım sistemini gör, değiştir ve paylaş
- **Etkin olanı** **Ayarlar → Tasarım sistemi** bölümünde **gör**.
- **Ayarlar → Tercihler → Tasarım sistemleri** bölümünden **başkasına geç**. Bir kuruluşun birkaç sistemi olabilir. [Marka mimarileri](/info/brand-architectures.html) olası düzenleri karşılaştırır.
- Bir tasarım sistemini `LollyBrand` dosyası olarak **paylaş**. Çalışma arkadaşın dosyayı içe aktarır ve aynı renkleri, yazı tiplerini ve kuralları alır.
- **Yönetilen tasarım sistemi** kuruluşundan gelir ve üzerinde kilit vardır. Düzenlemek için bir kopyasını oluştur.

![Ayarlar'da Tasarım sistemi sekmesi: etkin tasarım sistemi bir kapak ve sayfalar hâlinde](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details Geliştiriciler için: komut satırından marka paketi oluştur
`ingest:brand`, bir `tokens.json` dosyasını, içinde `$metadata.json` bulunan bir token seti klasörünü veya bir `project.penpot` arşivini okur.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` markayı profil olarak kaydeder ve kataloğunu oluşturur. Yeni paketi kullanmak için `LOLLY_PROFILE=acme` ile çalıştır. Bkz. [Yapılandırma](/info/configuration.html) ve [Tasarım belirteçleri](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Elindekileri içeri getir

- <!--i:pentool--> **Tasarımlar**, metinleri ve katmanları düzenlenebilir hâlde Lolly Design'da açılır. [Bir tasarım içe aktar](/info/design-import.html) sayfası her formatı listeler.
- <!--i:document--> **Sunumlar.** Bir PowerPoint dosyası bırakıp slaytlarını kullan veya [bütün sunumu tasarım sistemine taşı](/info/rebrand.html).
- <!--i:layers--> **Veri.** Bir grafiği, gündemi veya bilet setini doldurmak için tablo yapıştır veya CSV dosyası bırak.

Dosyaların cihazında okunur. Bir web sitesi de [bağlantıyla Lolly'de dosya açabilir](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Çok sayıda üret, paylaş ve otomatikleştir

Bir afiş ve e-tabloda dört satır:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> [Lolly Batch](/info/batch.html#make-many-versions-of-one-design)'te **her satır için bir tane yap**.
- <!--i:link--> Aynı tasarımı başka bir ekranda açan **bir bağlantı paylaş** veya [başkalarının hangi bölümleri değiştirebileceğini belirle](/info/create-a-tool.html).
- <!--i:download--> Baskı, ekran veya video için **dışa aktar**. Boyutlar ve formatlar [Dosya dışa aktar](/info/exporting.html) sayfasında.
- <!--i:cpu--> [Bir yapay zekâ asistanı](/info/collaborating-with-agents.html), [komut satırı](/info/cli.html) veya [MCP](/info/mcp.html) ile **otomatikleştir**.
