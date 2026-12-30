# Buang lokasi daripada foto

Foto boleh menyimpan tempat foto itu diambil, masanya dan telefon yang digunakan. Lihat apa yang ada di dalamnya, kemudian simpan salinan yang bersih. Lolly membaca foto pada peranti anda dan tidak memuat naik apa-apa.

<!--i:eti-checklist-->
## Bersihkan foto

::: steps
- <!--i:eti-upload--> **[Buka Verify](/#/verify)** Lepaskan foto anda pada halaman.
- <!--i:eti-eye--> **Baca kandungannya** **Metadata terbenam** menyenaraikan lokasi, peranti dan pembuatnya.
- <!--i:eti-download--> **Tekan Cleaned copy** Fail baharu tidak menyertakan butiran itu.
:::

::: note Foto iPhone
Foto HEIC belum mempunyai salinan bersih. Sebagai ganti, [tukarkannya kepada JPEG](/info/convert/heic-to-jpg/). Lokasi tidak dibawa bersama melainkan anda menandakan **Keep location**.
:::

<!--i:eti-file-->
## Fail lain

Verify membersihkan fail JPEG, PNG, SVG dan PDF, serta fail bunyi seperti MP3 dan WAV. Untuk dokumen Word, buka [Prepare for sharing](/#/prepare) dan pilih sifat yang hendak dibuang.

Daripada [baris perintah](/info/cli-files.html), kerja yang sama hanya memerlukan satu perintah:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Hendak menghantar dokumen yang ada nama dalam teksnya? [Hitamkan perkataan itu](/t/redact).
