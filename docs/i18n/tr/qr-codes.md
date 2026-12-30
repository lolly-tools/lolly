# Logonla bir QR kodu oluştur

Kendi renklerinde, ortasında logon olan bir QR kodu oluştur. Kod doğrudan senin adresini açar ve süresi hiç dolmaz. Hesap gerekmez.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Kodu oluştur

1. [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com)'u aç.
2. **URL** alanındaki adresin yerine `https://` ile başlayan kendi adresini yaz.
3. **Module colour** ve **Arka plan** renklerini ayarla. Telefonların kodu okuyabilmesi için açık bir rengin üstünde koyu bir renk kullan.
4. **Logo** bölümündeki **Centre logo** alanında logonu seç.
5. **Modules** bölümünde **Error correction** ayarını **High (30%)** yap. Kod, üstünde logo varken de okunur.

**Modules** bölümündeki **Quiet zone**, kodun çevresindeki boş kenardır. Bu kenarı 4 veya üzerinde tut. **Setup** bölümündeki **Encodes**, bir Wi-Fi ağı, kartvizit bilgisi veya takvim etkinliği için kod oluşturur.

<!--i:eti-download-->
## Dosyayı indir

**Dışa aktar** düğmesine bas ve bir format seç:

- <!--i:document--> Baskı için her boyutta **SVG veya PDF**.
- <!--i:photos--> Ekran veya mesaj için **PNG**.

<!--i:eti-user-check-->
## Kodu dene

Kodu paylaşmadan önce dosyayı bir telefonla okut. Baskı içinse son boyutunda basılmış bir kopyayı dene.

<!--i:eti-repeat-->
## Çok sayıda kod oluştur

Bir e-tablonun her satırına bir adres yaz, [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) her satır için bir dosya hazırlasın. [Komut satırından](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Kod oku

Kameradan, bir görselden veya metninden kod okumak için **Mod** ayarını **Scan** yap.
