# Mulai

Buka karya jadi, ganti kata-katanya dan ekspor versi Anda sendiri. Anda tidak memerlukan akun.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Contoh lainnya](/info/examples.html) · [Buat file pertama Anda, langkah demi langkah](/info/make-something.html) · [Apa itu Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Masukkan merek Anda

lolly.tools terbuka dengan [Lolly Demo](/info/lolly-demo.html), sistem desain contoh. Siapkan milik Anda sendiri dan semua alat memakai warna, font dan logo Anda.

![Ruang Colours di Lolly Design System Setup pada design system baru: satu chip langsung, satu field dan seluruh keputusan pertama](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Buka [Lolly Design System Setup](/#/start) dan mulai dengan apa yang Anda miliki:

- <!--i:palette--> **Satu warna.** Pilih warna utama Anda. Lolly membuat palet dari warna itu, dengan tampilan terang dan gelap.
- <!--i:upload--> **File token.** **Tambah dari…** menerima file token dari Penpot atau Tokens Studio, SVG atau paket `LollyBrand`.
- <!--i:pentool--> **Desain jadi.** Di Lolly Design, pilih **Impor desain** dan buka [file Figma, Penpot, Illustrator, InDesign atau PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Pedoman merek.** [Dari pedoman merek ke sistem desain](/info/onboard-a-brand.html) membahas satu identitas lengkap.

Anda bisa berhenti setelah satu warna. [Lolly Design System Setup](/info/brand-studio.html) menjelaskan setiap ruangnya.

::: details Lihat, ganti dan bagikan sistem desain
- **Lihat yang aktif** di **Pengaturan → Sistem desain**.
- **Ganti** di **Pengaturan → Preferensi → Sistem desain**. Satu organisasi bisa memiliki beberapa. [Arsitektur merek](/info/brand-architectures.html) membandingkan susunannya.
- **Bagikan** sistem desain sebagai file `LollyBrand`. Rekan kerja mengimpor file itu dan mendapat warna, font dan aturan yang sama.
- **Sistem desain terkelola** berasal dari organisasi Anda dan memiliki gembok. Buat salinan untuk menyuntingnya.

![Tab Sistem desain di Pengaturan: sistem desain aktif berupa sampul dan halaman](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details Untuk pengembang: buat paket merek dari baris perintah
`ingest:brand` membaca `tokens.json`, folder kumpulan token dengan `$metadata.json` atau arsip `project.penpot`.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` mendaftarkan merek sebagai profil dan membangun katalognya. Jalankan dengan `LOLLY_PROFILE=acme` untuk memakai paket baru. Lihat [Konfigurasi](/info/configuration.html) dan [Token Desain](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Masukkan yang sudah Anda miliki

- <!--i:pentool--> **Desain** terbuka di Lolly Design dengan teks dan layer yang bisa disunting. [Impor desain](/info/design-import.html) mencantumkan setiap format.
- <!--i:document--> **Presentasi.** Masukkan file PowerPoint dan pakai slide-nya, atau [pindahkan seluruh presentasi ke sistem desain Anda](/info/rebrand.html).
- <!--i:layers--> **Data.** Tempel tabel atau lepas file CSV untuk mengisi bagan, agenda atau satu set tiket.

File Anda dibaca di perangkat Anda. Situs web juga bisa [membuka file di Lolly lewat tautan](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Buat banyak, bagikan dan otomatisasikan

Satu poster dan empat baris di spreadsheet:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Buat satu untuk setiap baris** di [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Bagikan tautan** yang membuka karya yang sama di layar lain, atau [tentukan bagian yang bisa diubah orang](/info/create-a-tool.html).
- <!--i:download--> **Ekspor** untuk cetak, layar atau video. [Ekspor file](/info/exporting.html) membahas ukuran dan format.
- <!--i:cpu--> **Otomatiskan** dengan [asisten AI](/info/collaborating-with-agents.html), [baris perintah](/info/cli.html) atau [MCP](/info/mcp.html).
