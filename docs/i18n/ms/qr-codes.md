# Buat kod QR dengan logo anda

Buat kod QR dalam warna anda, dengan logo anda di tengah. Kod itu membuka alamat anda secara terus dan tidak pernah luput. Anda tidak memerlukan akaun.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Buat kod

1. Buka [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Gantikan alamat dalam **URL** dengan alamat anda, bermula dengan `https://`.
3. Tetapkan **Warna modul** dan **Latar belakang**. Gunakan warna gelap di atas warna cerah supaya telefon boleh membaca kod.
4. Di bawah **Logo**, pilih logo anda dalam **Centre logo**.
5. Di bawah **Modules**, tetapkan **Pembetulan ralat** kepada **Tinggi (30%)**. Kod tetap boleh diimbas dengan logo di atasnya.

Di bawah **Modules**, **Zon senyap** ialah jidar kosong di sekeliling kod. Kekalkan jidar itu pada 4 atau lebih. **Encodes**, di bawah **Setup**, membuat kod untuk rangkaian Wi-Fi, kad kenalan atau acara kalendar.

<!--i:eti-download-->
## Muat turun fail

Tekan **Eksport** dan pilih format:

- <!--i:document--> **SVG atau PDF** untuk cetakan, pada sebarang saiz.
- <!--i:photos--> **PNG** untuk skrin atau mesej.

<!--i:eti-user-check-->
## Uji kod

Imbas fail dengan telefon sebelum anda berkongsi kod. Untuk cetakan, uji satu salinan pada saiz akhirnya.

<!--i:eti-repeat-->
## Buat banyak kod

Letakkan satu alamat pada setiap baris hamparan dan [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) membuat satu fail bagi setiap baris. Daripada [baris perintah](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Baca kod

Tetapkan **Mod** kepada **Scan** untuk membaca kod daripada kamera, gambar atau teksnya.
