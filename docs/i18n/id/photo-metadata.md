# Hapus lokasi dari foto

Foto dapat menyimpan tempat pengambilannya, waktunya dan ponsel yang dipakai. Lihat isinya, lalu simpan salinan yang bersih. Lolly membaca foto di perangkat Anda dan tidak mengunggah apa pun.

<!--i:eti-checklist-->
## Bersihkan foto

::: steps
- <!--i:eti-upload--> **[Buka Verify](/#/verify)** Lepas foto Anda di halaman.
- <!--i:eti-eye--> **Baca isinya** **Metadata tersemat** mencantumkan lokasi, perangkat dan pembuatnya.
- <!--i:eti-download--> **Tekan Cleaned copy** File baru tidak memuat detail tersebut.
:::

::: note Foto iPhone
Foto HEIC belum memiliki salinan bersih. Sebagai gantinya, [konversi ke JPEG](/info/convert/heic-to-jpg/). Lokasi tidak ikut terbawa kecuali Anda mencentang **Keep location**.
:::

<!--i:eti-file-->
## File lain

Verify membersihkan file JPEG, PNG, SVG dan PDF, serta file suara seperti MP3 dan WAV. Untuk dokumen Word, buka [Prepare for sharing](/#/prepare) dan pilih properti yang ingin dihapus.

Dari [baris perintah](/info/cli-files.html), tugas yang sama cukup satu perintah:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Mengirim dokumen yang teksnya memuat nama? [Hitamkan kata-katanya](/t/redact).
