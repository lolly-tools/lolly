# Fotoğraftan konumu sil

Bir fotoğraf çekildiği yeri, saati ve telefonu içerebilir. İçinde ne olduğuna bak, sonra temiz bir kopya kaydet. Lolly fotoğrafı cihazında okur, hiçbir şey yüklemez.

<!--i:eti-checklist-->
## Bir fotoğrafı temizle

::: steps
- <!--i:eti-upload--> **[Verify'ı aç](/#/verify)** Fotoğrafını sayfaya bırak.
- <!--i:eti-eye--> **İçindekilere bak** **Gömülü meta veri** bölümü konumu, cihazı ve çekeni listeler.
- <!--i:eti-download--> **Temizlenmiş kopya'ya bas** Yeni dosyada bu bilgiler olmaz.
:::

::: note iPhone fotoğrafı
HEIC fotoğraflar için henüz temizlenmiş kopya yok. Bunun yerine [JPEG'e dönüştür](/info/convert/heic-to-jpg/). **Keep location** kutusunu işaretlemedikçe konum yeni dosyaya geçmez.
:::

<!--i:eti-file-->
## Diğer dosyalar

Verify; JPEG, PNG, SVG ve PDF dosyalarını, MP3 ve WAV gibi ses dosyalarını da temizler. Word belgesi için [Paylaşıma hazırla](/#/prepare) aracını aç ve hangi özelliklerin kaldırılacağını seç.

[Komut satırında](/info/cli-files.html) aynı iş tek bir komuttur:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Metninde adlar geçen bir belge mi gönderiyorsun? [O kelimeleri karart](/t/redact).
