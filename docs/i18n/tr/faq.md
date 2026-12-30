# Sorular & yanıtlar

`/info/start/faq.html` üzerinde akordeon olarak render edilen sık sorulan sorular.

**Nasıl güncellenir:** aşağıdaki her `##` başlığı bir sorudur. Başlığın altındaki her şey,
sonraki `##` başlığına kadar yanıttır. Yanıtlar sitenin hafif Markdown biçimini kullanır:
paragrafları boş bir satırla ayır. Soruları burada ekle, kaldır veya yeniden sırala ve
`pnpm run build:info` (veya `pnpm run dev:web`) komutunu yeniden çalıştır.
Derleme, ilk `##` üzerindeki her şeyi (bu başlığı ve bu notları) yok sayar.

Sıralama ilk kez kullanan birine göredir: önce işin iç yüzü, sonra dosyaların, ardından Lolly'yi edinme
ve çalıştırma, sonra kuruluşlar ve son olarak nasıl yapıldığı. Her sorunun bağlantı çapası
aynı konumdaki İngilizce sorudan oluşturulur; bu yüzden çeviri
İngilizce sırayı korur.

## Neden ücretsiz? İşin içinde ne var?

**Lolly'yi kendimiz için yaptık.** SUSE'nin dış hizmetlere hiçbir şey vermeden hazırlanmış, markaya uygun binlerce dosyaya ihtiyacı vardı. Biz de bunların hepsini cihazda yapan bir araç geliştirdik ve yaptığımız diğer her şey gibi açık kaynak olarak yayımladık. Her gün kullandığımız için bakımını sürdürüyoruz. **Hiçbir yükümlülük yok:** buradaki her şey biz olsak da olmasak da çalışır.

Yayımlanan her sürüm açık kaynak lisansını korur; bu yüzden kullandığın bir kopyayı kimse geri alamaz.

## SUSE ne kadarını gizli tutuyor? (yani bizi ne zaman yarı yolda bırakacak)

Motor, uygulamalar, şemalar ve genel araçlar açık kaynaktır. SUSE ticari markalarını, markalı araçlarını ve Lolly'yi kendi BT sistemlerine bağlayan çalışmaları gizli tutar.

Başka bir şirket 2023'te kurumsal Linux kaynaklarını kapattığında SUSE, o kodu açık tutmak için [OpenELA](https://openela.org)'nın kurucuları arasında yer aldı.

## Neden adı "Lolly Tools"?

Avustralya, Yeni Zelanda ve Britanya'da lolly şekerleme demektir. Bir araç sen eline alana kadar bekler; Lolly de kullanmadığın zamanlarda çalışmaz ve seni izlemez.

## Neden her şey yeşil?

lolly.tools, ana rengi yeşil olan örnek tasarım sistemi [Lolly Demo](/info/lolly-demo.html) ile açılır. Başka bir [renk varyantı](/info/colourways.html) seç veya [Ayarlar → Tasarım sistemleri](/#/settings?focus=design-systems-section) bölümünden kendi tasarım sistemine geç.

## Kendi markamı kullanabilir miyim?

Evet. **Lolly Design System Setup** (`#/start`), tek bir renkten, bir tasarım belirteçleri dosyasından veya hazır bir tasarımdan tasarım sistemi kurar. Sonra bütün araçlar o tasarım sistemini kullanır. Adımlar [Markanı ekle](/info/quickstart.html#put-your-brand-in) bölümünde.

Kuruluşundan gelen bir tasarım sisteminde kilit vardır ve sistem salt okunurdur. Değiştirmek için düzenlenebilir bir kopya oluştur.

## Dün yaptığım şey nerede?

- **Kaydet veya Farklı kaydet'e bastıysan:** aynı tarayıcıda veya uygulamada ana ekrandaki **Projeler**'i aç.
- **Yalnızca İndir'e bastıysan:** önce indirilenler klasörüne, sonra **Varlıklar**'a bak.

[İşini bul ve kurtar](/info/find-your-work.html) bütün durumları ele alır.

## Sekmeyi kapattım. İşim kayboldu mu?

Kaydettiğin işler **Projeler**'de. Bazı araçlar [sen çalışırken kaydeder](/info/find-your-work.html#which-tools-save-as-you-work) ve onların kaydedilmemiş işleri de **Projeler**'dedir. Diğer araçlarda sekmeyi kapattığında kaydedilmemiş işler kaybolur; önce **Farklı kaydet**'e bas.

## Dili nasıl değiştiririm?

Ana ekranın üst köşesindeki menüyü aç ve **Dil**'i seç. Lolly'de 27 dil var. Bu kılavuzların kendi dil düğmesi arama kutusunun yanındadır.

## Bir fotoğrafın arka planını nasıl kaldırırım?

Fotoğrafı **Varlıklar**'a ekle, fotoğrafı aç ve arka planı kaldırma seçeneğini (**Arka plan kaldırılıyor…**) seç. Lolly dekupe edilmiş bir kopya kaydeder ve fotoğraf cihazında kalır. Düz bir arka plan için **Renk anahtarı**'nı seç. Bu yöntem indirme gerektirmez.

## İşimi bağlantı yerine dosya olarak paylaşabilir miyim?

Evet. Tasarımda kendi fotoğrafların veya çok metin varsa Paylaş iletişim kutusunda bir **.lolly** dosyası seç. Tek dosyada tasarım, görselleri ve istersen araç da bulunur.

Adın yalnızca profilin izin veriyorsa eklenir. Lisanslı çizimler sen eklemedikçe dışarıda kalır. [İşini paylaşma](/info/using.html#sharing-your-work) her seçimi açıklar.

## Profil bilgilerim ne işe yarar?

Yaka kartındaki ad gibi, bu bilgileri isteyen araçları doldururlar. Cihazında kalırlar ve sen o seçeneği açmadıkça dosyalarına eklenmezler. Sync'in ve Lolly Work'ün neler gönderdiği [Gizlilik](/info/privacy.html) sayfasında.

## Mobil veya masaüstü uygulamalarını nasıl edinirim?

[Cihazında Lolly](/info/install.html) sayfasında her telefon, tablet ve bilgisayar için bir kılavuz ve bir indirme var.

Kuruluşun uygulamanın kendi kopyasını da derleyebilir: bkz. [Derleme kılavuzu](/info/build-guide.html).

## Lolly, WebGPU gerektirdiğini söylüyor. Ne yapabilirim?

Lolly, güncel tarayıcıların bir grafik özelliği olan WebGPU ile çizer. Sırayla şunları dene:

1. Tarayıcını güncelle.
2. Tarayıcı ayarlarında grafik veya donanım hızlandırmayı aç, sonra tarayıcıyı yeniden başlat.
3. [Denenmiş bir tarayıcı](/info/supported-environments.html) kullan.
4. Mac, iPhone veya iPad'de [uygulamayı kur](/info/install.html).

## Lolly, Figma, Penpot, Illustrator veya InDesign dosyalarımı düzenleyip render edebilir mi?

Evet. **Lolly Design**'da **Bir tasarım içe aktar**'ı seç ve dosyanı belirle: Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** veya **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, bir Affinity belgesi veya **herhangi bir SVG**. Hesap, eklenti veya tasarım uygulaması lisansı gerekmez.

Metin düzenlenebilir kalır ve görseller kitaplığına eklenir. Her uygulamadan nelerin geldiği [Bir tasarım içe aktar](/info/design-import.html) sayfasında.

## İki kişi internet olmadan aynı tasarım üzerinde çalışabilir mi?

Evet, aynı ağda, telefonun kişisel erişim noktasında bile. Bir kişi daveti bağlantı, QR kodu veya kısa kod olarak paylaşır, diğeri kabul eder. Farklı ağlardaki kişiler için Lolly Work kullan. Bkz. [Birlikte çalışmak](/info/collaborate.html).

## Bir özelliği nasıl açar veya kapatırım?

[Ayarlar → Ek seçenekler](/#/settings?focus=feature-flags-section) bölümünü aç ve anahtarları kullan. Kuruluşun bunlardan bazılarını senin için ayarlayabilir; onların üstünde etiket vardır.

## Yardımcı araçları araçlardan ayıran nedir?

Araç yeni bir şey üretir. Yardımcı araç, elindeki bir dosyada tek bir iş yapar; örneğin PDF sıkıştırır, fotoğraf dönüştürür veya gizli verileri kaldırır. Dosyan cihazında kalır, böylece bir sözleşme veya aile fotoğrafı tanımadığın bir web sitesine gitmez. [Yardımcı araçlara bak](/info/utilities.html).

![Yardımcı araçlar sekmesi; Lolly Compare, Lolly Convert, Paylaşıma hazırla ve Lolly Verify kartlarıyla](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## Kuruluşumuz SSO, paylaşılan projeler ve onaylar kullanabilir mi?

Evet, kuruluşunun çalıştırdığı açık kaynaklı sunucu **Lolly Work** ile. Çoklu oturum açma, paylaşılan projeler ve varlıklar, onaylar ve denetim kayıtları ekler.

Kuruluşunda zaten Lolly Work varsa [Lolly'yi kuruluşunda kullan](/info/organisation.html) sayfasını oku. Sunucu kurmak için [Lolly Work'ü kur](/info/work-deployment.html) sayfasından başla.

## Lolly'yi benimserken hangi engellerle karşılaşabilirim?

Bir ekibin çalışma biçimini değiştirmek kurulumdan uzun sürer. Birinin tasarım sistemini ve ilk şablonları hazırlaması gerekir. Ekibinin sık yaptığı tek bir tasarımla başla ve eski sürümü yenisiyle karşılaştır.

[Benimseme ve yönetişim](/info/adoption-governance.html) rolleri, pilot uygulamaları ve nelerin ölçüleceğini anlatır.

## Lolly "vibe coding" ile mi yazıldı?

Lolly'yi insanlar ve yapay zekâ modelleri birlikte yaptı. Mimariyi bir insan kurdu, kodu inceledi ve sanat yönetimini üstlendi. Farklı şirketlerin birkaç modeli koda, araştırmaya ve birçok yerde içeriğe yardım etti.

Lolly'nin bağımlılıklarındaki yüksek veya kritik düzeyli bir güvenlik bildirimi sürümü durdurur. İstisna için onay ve yazılı bir gerekçe gerekir. Güncel istisnalar ve bir güvenlik açığının nasıl bildirileceği [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) dosyasında.

Derleme ayrıca kod yorumlarında, uygulamada ve bu belgelerde makine yazısı gibi okunan ifadeleri reddeder; amaç metni sade tutmaktır. Bunun bir yan etkisi, bir algılayıcının hangi metni modelin yazdığını ayırt etmekte zorlanabilmesidir. Bunu amaçlamadık.

**Üretken yapay zekâ açıklaması:**

- **LLM tarafından yazılan kod:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (bu liste genişleyebilir)
- **LLM ile keşif:** Gemini 3.1, Fable, Codex Astra
- **Belgeler:** Sonnet 5
- **Açık kaynak kütüphaneler:** SBOM, yorumlar ve dosya başlıklarında belirtilen ilgili yazarları

Bu liste, Lolly'ye dahil edilen üçüncü taraf modellerini içermez.

**İnsan katkıları:**
- **Fikir geliştirme, inceleme ve geri bildirim:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, Penpot Topluluğu, Tim Hildred (liste eksiksiz değildir)
- **Mimari, sanat yönetimi & yapay zekâ çöplerini temizleme:** Andy Fitzsimon

## SUSE markalı araçlar nereye gitti?

SUSE'nin ticari markalarını içerdikleri için gizli bir depoda tutulurlar. Lolly'nin herkese açık kopyasında genel araçlar ve senin dolduracağın boş bir tasarım sistemi vardır.

## Lolly logosu hangi aromada?

Misket limonu, nane veya elma; kime sorduğuna bağlı.

## Lolly içerik egemenliğiyle neyi kastediyor?

İçeriğinin nasıl üretileceği, saklanacağı ve taşınacağı ve hangi sistemlerden geçeceği senin denetimindedir. [İçerik egemenliği](/info/content-sovereignty.html) her denetimi ve sınırlarını açıklar.

## Mevcut DAM sistemimizi koruyabilir miyiz?

Evet. Lolly Work seçili varlıkları Lolly araçlarına bağlarken desteklenen bir DAM, esas kayıt kaynağı olarak kalabilir. Kaynağa erişim, izin verilen düzenlemeler, kullanım hakları ve bitmiş çıktının onayı ayrı kararlardır. [Lolly'yi mevcut DAM sisteminle kullan](/info/use-with-dam.html) bu düzeni açıklar ve [SUSE'nin Brandfolder deneyimi](/info/suse-brandfolder.html) benimseme sürecindeki başarılı kullanımı kaydeder.
