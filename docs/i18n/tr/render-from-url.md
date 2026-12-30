# Web adresinden görsel çiz

Bir aracın ayarlarını bir adrese yaz, lolly.tools sana SVG veya PNG ile yanıt versin. Adresi bir README'de veya wiki'de kullan. Hesap da anahtar da gerekmez.

Bu adres aşağıdaki görseli oluşturur:

```
https://lolly.tools/tool/gradient.svg?color1=fac044&color2=ef9275&color3=f39dbd&color4=5fcaff
```

::: try address-gradient
:::

<!--i:eti-url-->
## Adresin parçaları

| Bölüm | Örnek |
|---|---|
| Araç | `gradient`, `wordmark`, `qr-code` |
| Format | `.svg` veya `.png` |
| Ayarları | `?color1=fac044&color2=ef9275` |

Her ayarın adı, aracın kendi bağlantısındakiyle aynıdır ve ayarları `&` birleştirir. Bir araç aç, görünümü değiştir ve adres çubuğunda `?` işaretinden sonraki bölümü kopyala.

<!--i:eti-image-->
## Bir sayfada kullan

```html
<img src="https://lolly.tools/tool/wordmark.svg?text=Form" alt="Form">
```

::: warning Adres herkese açıktır
Sunucunun günlükleri adresi saklar. İçine ad, e-posta adresi veya parola yazma.
:::

<!--i:eti-eye-->
## Hangi araçlar çalışır

Sunucuda tarayıcı yoktur, bu yüzden tek bir çizimden oluşan araçları çizer: QR Kodu, Wordmark, Gradyan ve Logo Duvarı. Gradyan yalnızca SVG verir. Design veya Grafik gibi sayfa düzeni kuran araçlar tarayıcı ister. Bunları çizmenin üç yolu var:

- **Paylaşım bağlantısı.** `https://lolly.tools/t/chart?…` tasarımı okurun kendi tarayıcısında açar.
- **[Komut satırı](/info/cli-rendering.html).** Tek bir komut dosyayı yazar.
- **[MCP](/info/mcp.html).** Görseli bir ajan ister.

Adresi kendi sunucunda çalıştırmak için [Doğrudan bağlantılı render URL'leri](/info/mcp.html#hot-link-render-urls) bölümüne bak. Sınırlar ve önbellek kuralları da orada.
