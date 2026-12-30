# Buat kode QR dengan logo Anda

Buat kode QR dalam warna Anda, dengan logo Anda di tengah. Kode itu langsung membuka alamat Anda dan tidak pernah kedaluwarsa. Anda tidak memerlukan akun.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Buat kodenya

1. Buka [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Ganti alamat di **URL** dengan alamat Anda, dimulai dengan `https://`.
3. Atur **Warna modul** dan **Latar belakang**. Pakai warna gelap di atas warna terang agar ponsel bisa membaca kodenya.
4. Di bagian **Logo**, pilih logo Anda di **Centre logo**.
5. Di bagian **Modules**, atur **Koreksi kesalahan** ke **Tinggi (30%)**. Kode tetap bisa dipindai dengan logo di atasnya.

Di bagian **Modules**, **Zona tenang** adalah tepi polos di sekeliling kode. Pertahankan nilainya di 4 atau lebih. **Encodes**, di bagian **Setup**, membuat kode untuk jaringan Wi-Fi, kartu kontak atau acara kalender.

<!--i:eti-download-->
## Unduh file

Tekan **Ekspor** dan pilih format:

- <!--i:document--> **SVG atau PDF** untuk cetak, dalam ukuran apa pun.
- <!--i:photos--> **PNG** untuk layar atau pesan.

<!--i:eti-user-check-->
## Uji kodenya

Pindai file dengan ponsel sebelum Anda membagikan kodenya. Untuk cetak, uji satu salinan dalam ukuran akhirnya.

<!--i:eti-repeat-->
## Buat banyak kode

Tulis satu alamat di setiap baris spreadsheet dan [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) membuat satu file untuk setiap baris. Dari [baris perintah](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Baca kode

Atur **Mode** ke **Scan** untuk membaca kode dari kamera, gambar atau teksnya.
