# Güven

Lolly dosyalarını kendi cihazında hazırlar. Bu kılavuzlar bunun nasıl çalıştığını ve nasıl kendin kontrol edeceğini anlatır.

> **Lolly'de internet isteğe bağlıdır: işine yaradığında kullan, denetimi asla elden bırakma.** Seçtiğin bir yazı tipi, aradığın bir yer, paylaştığın bir bağlantı: internette olan her şey yalnızca sen istediğin için olur. Yaptığın hiçbir şey, sen göndermedikçe veya Sync gibi bunu yapan bir özelliği açmadıkça cihazından çıkmaz. Uygulama, cihazda çalışan bir yapay zekâ modelini indirmeden önce sorar. Lolly Design System Setup da Google'dan yazı tipi getirmeden önce sorar. Seni dinleyen kimse yok. Çevrimdışı ol, elindeki her şey çalışmaya devam eder. **Özgürlük tatlıdır.**

<!--i:eti-checklist-->
## Bugün neleri kontrol edebilirsin

::: cards
- <!--i:eti-lock--> **[Dosyaların sende kalır](/info/privacy.html)** Hesap yok, analitik yok. Gizlilik politikası, uygulamanın yapabileceği her isteği listeler.
- <!--i:eti-stamp--> **[Bir dosya nereden geldi](/info/content-credentials-identity.html)** Dışa aktarımlar varsayılan olarak Content Credentials ile imzalanır ve eski kimlik bilgileri korunur.
- <!--i:eti-search--> **[Dosyadaki gizli veriler](/info/verify-yourself.html)** Bir fotoğrafın veya PDF'in içindeki konumu, adları ve düzenlemeleri gör, sonra kaldır.
- <!--i:eti-sparkles--> **[Yapay zekânın yaptığı](/info/ai-features.html)** Lolly'nin ürettiği görseller yapay zekâ ürünü olarak işaretlenir.
- <!--i:eti-award--> **[Kimin eserini kullandın](/info/creative-rights.html)** Lolly her kaynağın lisansını kaydeder ve vermen gereken atıfları listeler.
- <!--i:eti-globe--> **[Bir sunucu neleri görebilir](/info/server-surface.html)** Her hizmet, ne aldığı ve veriyi ne kadar sakladığı.
:::

<!--i:eti-stamp-->
## Herhangi bir dosyayı kontrol et

Bir dosyayı [Lolly Verify](/#/verify)'a bırak. Kontrol cihazında çalışır.

![Lolly Verify, yapay zekâyla yapılmış bir fırtına görseliyle. Kimlik bilgisi sağlam ve dosya değişmemiş](/t/url-shot?url=%2F%23%2Fverify%3Fsrc%3D%2Finfo%2Fthe-flood.webp&width=1240&height=940&dpi=192&waitMs=6000&waitSelector=.valid-steps&walker=1&format=svg&rasterDpi=96&css=.vf-body%7Bdisplay%3Anone%21important%7D&cropSelector=.valid-result&dark=1&filename=cc-verify-masthead)

[Lolly Verify neleri denetler](/info/what-verify-checks.html) sayfası her sonucu açıklar.

<!--i:eti-building-->
## Sunucuyu kuruluşun çalıştırıyorsa

Bir Lolly Work sunucusu, oturum açmaların ve onay gibi kurallara tabi diğer eylemlerin denetim günlüğünü tutar. Hangi uygulama sürümlerinin bağlandığını ve oturumun açıkken hangi cihazlardan bağlandığını da kaydeder. Kullanım sayıları araç kimliklerini ve dosya formatlarını içerir, yazdıklarını asla içermez. Kuruluşun bu sayıları kapatabilir. Bağlandığında uygulama bunu sana söyler. Bkz. [Telemetri ve panolar](/info/work-telemetry.html).

<!--i:eti-search-->
## Bütün kılavuzlar

::: cols
## Dosyaların ve verilerin

- [Gizlilik Politikası](/info/privacy.html)
- [Kendin doğrula](/info/verify-yourself.html)
- [Content Credentials](/info/content-credentials-identity.html)
- [Yaratıcı haklar ve atıflar](/info/creative-rights.html)
- [İşini içeri ve dışarı taşı](/info/data-transfer.html)
- [İçerik egemenliği](/info/content-sovereignty.html)

## Neye inanıyoruz

- [İlkeler](/info/tenets.html)
- [Yapay zekâya yaklaşımımız](/info/ai-stance.html)
- [Girdi, taklit değil](/info/input-not-impersonation.html)
- [Yapay zekâsız Lolly](/info/without-ai.html)
- [Kapsayıcı tasarım](/info/inclusive-design.html)
- [Hiç kabul etmediğimiz takas](/info/status-quo.html)
- [Beatrice Warde](/info/beatrice-warde.html)
- [Devlerin omuzlarında](/info/shoulders-of-giants.html)

## Güvenlik incelemesi için

- [Güvenlik ve doğrulama](/info/security.html)
- [Tehdit modeli](/info/threat-model.html)
- [Sunucu yüzeyi](/info/server-surface.html)
- [Lolly Work platform güvenliği](/info/work-security-platform.html)
- [Veriler nerede saklanır](/info/work-data-lifecycle.html)
- [Yapay zekâ işaretleme ve AB Yapay Zekâ Yasası](/info/eu-ai-act.html)
- [Lolly'nin okuduğu bütün formatlar](/info/parser-inventory.html)
- [Lolly Verify'da yapay zekâ kanıtı](/info/verify-ai-evidence.html)
- [Content Credentials mühendisliği](/info/content-credentials-engineering.html)
:::

---

Lolly [açık kaynaktır](https://github.com/lolly-tools/lolly) ve yayımlanan bir sürüm hep ücretsiz kalır. Lisanslar [Lolly'nin diğerleriyle karşılaştırması](/info/positioning.html) sayfasında.

**Lolly'yi kendimiz için yaptık.** SUSE'nin dış hizmetlere hiçbir şey vermeden hazırlanmış, markaya uygun binlerce dosyaya ihtiyacı vardı. Biz de bunların hepsini cihazda yapan bir araç geliştirdik ve yaptığımız diğer her şey gibi açık kaynak olarak yayımladık. Her gün kullandığımız için bakımını sürdürüyoruz. **Hiçbir yükümlülük yok:** buradaki her şey biz olsak da olmasak da çalışır.

Burada kodla uyuşmayan bir sayfa mı buldun? [Bir issue aç](https://github.com/lolly-tools/lolly/issues), hatayı düzeltelim.
