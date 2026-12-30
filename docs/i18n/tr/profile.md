# Profiller

Adını ve iletişim bilgilerini bir kez yaz, araçlar doldursun: kartvizit, e-posta imzası, yaka kartı veya sertifika. Profilin cihazında kalır ve hesap gerekmez.

::: try business-card crew-certificate
:::

<!--i:eti-user-check-->
## Bir profilde neler bulunur

**Ayarlar → Tercihler → Bilgilerin** bölümünü aç, istediğin alanları doldur ve **Profili kaydet**'e bas. Bütün alanlar isteğe bağlıdır.

![Ayarlar'da Bilgilerin bölümü](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Ddetails-section&width=1440&height=900&dpi=192&waitMs=1600&format=svg&walker=1&localize=1&dark=1&filename=profile-details)

- <!--i:usercheck--> **Bilgilerin** - ad, e-posta, telefon, şehir, ülke ve bir portre fotoğrafı.
- <!--i:sliders--> **Tercihlerin** - tema, renk varyantı, erişilebilirlik ve [diğer ayarlar](/info/dashboard.html).
- <!--i:folder--> **İşlerin** - kaydedilmiş oturumlar, yüklenen görseller ve etkinlik sayıları.

<!--i:eti-pen-->
## Araçlar profilini nasıl kullanır

**Alanları doldurmak için.** Adını isteyen bir araç senin adınla başlar. Değeri araçta değiştirebilirsin, profilin aynı kalır.

**Adını yazmak için.** Adını ve iletişim bilgilerini dışa aktardığın dosyalara ve Lolly Batch çalıştırmalarına eklemek için **Oluşturmak için bilgilerimi kullan** anahtarını aç. Sen açana kadar kapalıdır. Kapalıyken de dosyada Lolly ile yapıldığına dair bir kayıt bulunur.

<!--i:eti-users-->
## Sen, bir ekip veya bir rol

Bir profil sana, bir ekibe veya bir role ait olabilir. Ekip için ortak adını, grup e-posta adresini ve logosunu kullan, sonra herkese aynı profil dosyasını gönder. Etkinlik yöneticisi gibi bir rol için o profili etkinlik süresince yükle, sonra kendi profiline dön.

<!--i:eti-copy-->
## Birkaçını sakla, birini kullan

Lolly aynı anda tek bir profil kullanır. Başka birine geçmek için **Ayarlar → Tercihler → Depolama** bölümüne git:

::: steps
- <!--i:eti-download--> **Bu profili sakla** **Verilerimi dışa aktar**'a bas ve `.zip` dosyasına profilin adını ver.
- <!--i:eti-trash--> **Uygulamayı temizle** **Tüm verilerimi temizle**'ye bas.
- <!--i:eti-upload--> **Diğerini yükle** **Veri içe aktar…**'a bas ve dosyasını seç.
:::

::: warning Temizlemeden önce dışa aktar
**Tüm verilerimi temizle** kaydettiğin işleri bu cihazdan siler. Dışa aktardığın dosya senin kopyandır.
:::

::: details Aynı anda iki profil ve temizlemeden içe aktarma
İki profili birden kullanmak için ikinci bir tarayıcı profili, kullanıcı hesabı veya web uygulamasının ikinci bir kurulumunu kullan.

Temizlemeden içe aktarırsan ikisi birleşir. Oturumlar ve görseller eklenir; ikisinde de olanın en son kaydedileni kalır. Kendi bilgilerin değişmez, boş alanlar dosyadaki değerleri alır. Dosyada neler olduğunu [İşini başka bir cihaza taşı](/info/find-your-work.html#move-your-work-to-another-device) listeler.
:::

<!--i:eti-lock-->
## Gizlilik

Profilin bu cihazda saklanır. Bilgilerin; bir yedekle veya Sync kopyasıyla, paylaştığın ya da dışa aktardığın içerikle ve Content Credentials için kaydolduğunda cihazdan çıkabilir.

**Tüm verilerimi temizle** bu cihazı temizler. Depolama sağlayıcındaki veya kuruluşundaki kopyaları silmez. Bkz. [Gizlilik Politikası](/info/privacy.html).

::: details Lolly Work kullanan bir kuruluşta profiller
[Bir kuruluşun Lolly'sinde](/info/organisation.html) oturum açtığında, kuruluşun politikası profil alanlarını doldurabilir veya kilitleyebilir. Kilitli alanda bir asma kilit görünür.

Ekip profili dosyası kimseye üyelik vermez ve bir iş hesabının yerine geçmez. **Oluşturmak için bilgilerimi kullan** dışa aktarımlarında adının geçip geçmeyeceğini belirler. Oturum açma, paylaşılan işler, telemetri ve denetim kayıtları [ayrı konulardır](/info/privacy.html#organisation-services-with-lolly-work).
:::

::: details Profil, tasarım sistemi ve yetenekler

- **Profil** - sen, ekibin veya rolün.
- **Tasarım sistemi** - bütün araçların kullandığı renkler, yazı tipleri ve logolar. Bkz. [Lolly Design System Setup](/info/brand-studio.html).
- **Yetenekler** - uygulamadaki özellikler ve araçlar.
- **İçerik profili** - bir dağıtımın araçlarını ve kataloğunu seçen derleme ayarı. Bkz. [Sözlük](/info/glossary.html).
- **Bağlantıdaki `profile`** - dışa aktarmanın [renk profili](/info/url-parameters.html#print).
- **Doğrulanmış kimlik** - e-postanı imzalı dışa aktarımlarına bağlayan isteğe bağlı bir sertifika. Gömülüp gömülmeyeceğini **Oluşturmak için bilgilerimi kullan** belirler. Bkz. [Content Credentials](/info/content-credentials-identity.html).

Araç yazarları [`bindToProfile`](/info/tool-inputs.html#bindtoprofile) ve [`host.profile`](/info/host-api.html#host-profile) sayfalarını okuyabilir.
:::
