# Mula

Buka karya siap, tukar perkataannya dan eksport versi anda sendiri. Anda tidak memerlukan akaun.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Contoh lain](/info/examples.html) · [Buat fail pertama anda, langkah demi langkah](/info/make-something.html) · [Apakah Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Masukkan jenama anda

lolly.tools dibuka dalam [Lolly Demo](/info/lolly-demo.html), sistem reka bentuk contoh. Sediakan sistem anda sendiri dan setiap alat menggunakan warna, fon dan logo anda.

![Ruang Colours Lolly Design System Setup pada sistem reka bentuk baharu: satu cip langsung, satu medan dan keseluruhan keputusan pertama](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Buka [Lolly Design System Setup](/#/start) dan mulakan dengan apa yang anda ada:

- <!--i:palette--> **Satu warna.** Pilih warna utama anda. Lolly membuat palet daripada warna itu, dengan rupa terang dan gelap.
- <!--i:upload--> **Fail token.** **Tambah daripada…** menerima fail token daripada Penpot atau Tokens Studio, SVG atau pek `LollyBrand`.
- <!--i:pentool--> **Reka bentuk siap.** Dalam Lolly Design, pilih **Import reka bentuk** dan buka [fail Figma, Penpot, Illustrator, InDesign atau PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Garis panduan jenama.** [Daripada garis panduan jenama kepada sistem reka bentuk](/info/onboard-a-brand.html) merangkumi identiti penuh.

Anda boleh berhenti selepas satu warna. [Lolly Design System Setup](/info/brand-studio.html) menerangkan setiap ruang.

::: details Lihat, tukar dan kongsi sistem reka bentuk
- **Lihat yang aktif** dalam **Tetapan → Sistem reka bentuk**.
- **Tukar** dalam **Tetapan → Pilihan → Sistem reka bentuk**. Sesebuah organisasi boleh mempunyai beberapa. [Seni bina jenama](/info/brand-architectures.html) membandingkan susunannya.
- **Kongsi** sistem reka bentuk sebagai fail `LollyBrand`. Rakan sekerja mengimport fail itu dan mendapat warna, fon dan peraturan yang sama.
- **Sistem reka bentuk terurus** datang daripada organisasi anda dan mempunyai mangga. Buat salinan untuk menyuntingnya.

![Tab Sistem reka bentuk dalam Tetapan: sistem reka bentuk aktif sebagai kulit dan halaman](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details Untuk pembangun: bina pek jenama daripada baris perintah
`ingest:brand` membaca `tokens.json`, folder set token dengan `$metadata.json` atau arkib `project.penpot`.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` mendaftarkan jenama sebagai profil dan membina katalognya. Jalankan dengan `LOLLY_PROFILE=acme` untuk menggunakan pek baharu itu. Lihat [Konfigurasi](/info/configuration.html) dan [Token Reka Bentuk](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Bawa masuk apa yang anda sudah ada

- <!--i:pentool--> **Reka bentuk** dibuka dalam Lolly Design dengan teks dan lapisan yang boleh disunting. [Import reka bentuk](/info/design-import.html) menyenaraikan setiap format.
- <!--i:document--> **Pembentangan.** Masukkan fail PowerPoint dan gunakan slaidnya, atau [pindahkan seluruh pembentangan ke sistem reka bentuk anda](/info/rebrand.html).
- <!--i:layers--> **Data.** Tampal jadual atau lepaskan fail CSV untuk mengisi carta, agenda atau satu set tiket.

Fail anda dibaca pada peranti anda. Laman web juga boleh [membuka fail dalam Lolly daripada pautan](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Buat banyak, kongsi dan automasikan

Satu poster dan empat baris dalam hamparan:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Buat satu bagi setiap baris** dalam [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Kongsi pautan** yang membuka karya yang sama pada skrin lain, atau [tetapkan bahagian yang boleh diubah oleh orang](/info/create-a-tool.html).
- <!--i:download--> **Eksport** untuk cetakan, skrin atau video. [Eksport fail](/info/exporting.html) merangkumi saiz dan format.
- <!--i:cpu--> **Automasikan** dengan [pembantu AI](/info/collaborating-with-agents.html), [baris perintah](/info/cli.html) atau [MCP](/info/mcp.html).
