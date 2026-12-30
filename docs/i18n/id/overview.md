# Arsitektur Lolly

![Ikon Lolly - Permen lolipop besar berwarna hijau dan putih](/info/icon.svg)

Lolly memiliki satu mesin, beberapa shell dan paket-paket alat. Mesin menggambar setiap file, shell menjalankan mesin di satu platform, dan alat adalah folder data yang bisa dimuat shell mana pun. Untuk mengetahui apa yang dilakukan Lolly dan siapa penggunanya, baca [Cara kerja Lolly](/info/how-lolly-works.html) lebih dulu.

[`engine/README.md`](https://github.com/lolly-tools/lolly/blob/main/engine/README.md) memetakan engine modul demi modul dan dihasilkan dari kodenya. [Model Ancaman & Batas Kepercayaan](/info/threat-model.html) menjelaskan arsitektur yang sama sebagai batas kepercayaan dan mencantumkan apa yang dianggap tidak tepercaya oleh engine.

<!--i:eti-layers-->
## Gambaran besar

Alat adalah data, di lapisan atas. Engine di tengah tidak bergantung pada platform apa pun. Shell di lapisan bawah menerapkan satu kontrak, dan katalog menyediakan kontennya.

![Alat menyediakan manifes, templat dan hook ke engine bersama. Shell web, Tauri dan terminal menerapkan jembatan kapabilitas HostV1 serta membaca alat dan aset dari katalog.](/info/diagrams/concepts/platform-layers.svg)

Apa pun yang bisa dijelaskan dengan data murni dan Handlebars termasuk dalam **engine**. Apa pun yang menyentuh DOM, sistem file, jaringan atau API browser maupun sistem operasi termasuk dalam **host**, yaitu sisi shell dari jembatan. Engine bersifat sumber terbuka. Tidak ada hal yang khusus untuk satu merek di dalam engine.

<!--i:eti-folder-shared-->
## Struktur repositori

Lolly berada dalam satu repositori. Setiap direktori di bawah ini adalah direktori biasa, kecuali `brands/suse`: submodul git **privat** berisi paket alat dan katalog SUSE, yang tidak diambil oleh klona publik. Profil konten (`profiles.json`) menentukan paket mana yang dibaca oleh build. Setiap proses menentukan profilnya sendiri, dan tidak ada sakelar global. [Panduan Build](/info/build-guide.html) memuat perintah klona dan cara membuat commit perubahan di dalam paket privat.

| Direktori | Isinya |
|---|---|
| `engine/` | Inti yang tidak terikat platform: loader, runtime, input, templat, mode URL, satuan dan modul format |
| `shells/` | Aplikasi web, aplikasi desktop dan seluler Tauri, CLI, TUI dan ekstensi browser |
| `packages/` | Antara lain SDK pembuat alat (`@lolly-tools/core`), komponen shell Node bersama dan perender dokumentasi |
| `community/` | Alat yang tidak terikat merek, beserta paket emoji bersama |
| `brands/` | Paket merek: `lolly-demo` (Lolly Demo, sistem desain yang dipakai lolly.tools), `lolly-start` (paket awal kosong) dan `suse` yang privat |
| `services/` | Layanan MCP, sertifikat dan Penpot yang opsional, serta kode server yang dipakai bersama |
| `schemas/` | JSON Schema untuk manifes alat, entri aset dan referensi aset |
| `scripts/`, `tests/`, `docs/`, `api/` | Skrip build dan katalog, rangkaian pengujian engine, dokumentasi ini dan bundel serverless yang dihasilkan |

::: details File engine dan shell yang pertama Anda temui
```
engine/src/
  index.ts          public surface: loader, runtime, template, inputs, url-mode
  loader.ts         fetches and validates tool files
  runtime.ts        orchestrates one mounted tool, from load to export
  template.ts       Handlebars hydration and annotateTemplate
  inputs.ts         manifest to runtime input model
  url-mode.ts       URL to input state and back
  validate.ts       JSON Schema validation of manifests
  compose.ts        nested tool renders (composes)
  embed.ts          portable lolly.tools embed URLs
  bridge/host-v1.ts type re-export of the @lolly-tools/core contract

shells/web/src/
  main.ts           boot and routing
  bridge/           the web implementations of the host APIs
  catalog/sync.ts   boot-time catalog sync and offline cache
  views/            the gallery, tool, projects, free canvas and the other views
  pro/              Batch (#/batch)

shells/cli/         bin/lolly.ts (entry), src/run.ts (headless render), src/bridge.ts
shells/tui/         src/main.tsx (the full-screen app), src/bridge.ts
```
:::

::: note Tidak ada direktori `tools/` atau `catalog/` di root repositori
`packages/node-shell/src/content-roots.ts` memakai `profiles.json` untuk menemukan setiap alat dan katalognya. Pasangan `tools/` dan `catalog/` yang sebenarnya hanya ditulis ke keluaran build, seperti `dist/`, isi RPM atau image kontainer, karena browser mengambil kedua path itu lewat HTTP.
:::

<!--i:eti-monitor-->
## Tempat Lolly berjalan

Setiap aplikasi memakai engine dan file alat yang sama.

- **Aplikasi web.** Aplikasi web progresif. Aplikasi ini berfungsi offline setelah service worker menyimpan alat dan aset di cache. Tidak perlu akun, dan status disimpan di IndexedDB pada setiap perangkat. Satu tata letak responsif melayani desktop dan ponsel. Di ponsel, kontrol menjadi panel bawah dan kontrol ekspor terbuka dari pil mengambang.
- **Aplikasi desktop dan seluler.** Paket Tauri dari aplikasi web yang sama, dengan dialog file bawaan sistem, status di sistem file dan penggunaan offline sepenuhnya.
- **CLI.** `lolly <tool-id> --input=value --output=file.png` memuat engine yang sama dalam DOM headless dan menulis filenya. Ini adalah mode URL lewat transport yang berbeda. Lihat [CLI](/info/cli.html).
- **TUI.** Aplikasi terminal layar penuh yang mengutamakan keyboard. Aplikasi ini memakai jembatan milik CLI dan menyimpan sesi di disk: di folder aplikasi desktop jika aplikasi itu terpasang, atau di `~/.lolly` jika tidak. Browser headless terbatas hanya dijalankan jika sebuah format memerlukannya. Lihat [TUI](/info/tui.html).

![Tampilan terbagi di desktop: kontrol yang dihasilkan dari manifes di kiri, kanvas langsung di kanan](/t/url-shot?url=%2F%23%2Ftool%2Fchart&width=1440&height=900&dpi=192&waitMs=2200&walker=1&format=svg&filename=aud-web-split)

Pada lebar layar ponsel, panel kontrol berada di atas dan pratinjau memenuhi layar.

![Audiogram di layar selebar 430px: panel kontrol di atas, karya persegi yang sudah jadi di bawah dan pil ekspor mengambang](/t/url-shot?url=%2F%23%2Ftool%2Faudiogram%3Faudio%3Dzzfxm%3A7%3Alofi%26title%3DField%2520notes%26subtitle%3DEpisode%252012%26style%3Dwave&width=430&height=900&dpi=192&waitMs=3200&css=%23ag-wave%7Bdisplay%3Anone!important%7D.ag-ph%7Bdisplay%3Ablock!important%7D&walker=1&format=svg&rasterDpi=110&dark=1&filename=ov2-phone-audiogram)

Aplikasi web juga menyertakan **Batch** (`#/batch`, `shells/web/src/pro/`), grid bergaya spreadsheet yang merender banyak baris sekaligus dari satu atau beberapa alat. Lihat [Batch dan Lolly Multi-edit](/info/batch.html#make-many-versions-of-one-design). **Pengaturan → Kemampuan** mencantumkan semua yang bisa dilakukan Lolly.

![Kisi Batch dengan empat papan nama ruangan, satu di setiap baris](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26options&width=1240&height=540&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AH%3Bpress%3Aa%3Bpress%3Al%3Bpress%3Al%3Bpress%3ASpace%3Bpress%3AB%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AF%3Bpress%3Ao%3Bpress%3Ay%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AT%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3Ar%3Bpress%3Aa%3Bpress%3Ac%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=ov2-batch-grid)

<!--i:eti-lock-->
## Komitmen arsitektur

Keputusan ini sudah ditetapkan. Setiap keputusan lain dalam basis kode bergantung padanya, jadi mengubah salah satunya merupakan pekerjaan besar.

### 1. Alat deklaratif, dengan jalur alternatif imperatif

Sebuah alat terdiri dari manifes (`tool.json`), templat (`template.html`) dan `hooks.js` opsional. **Manifes mendeklarasikan input**. Input tidak pernah disimpulkan dari token Handlebars dalam templat. Sebagian besar alat hanya terdiri dari manifes dan templat, sehingga orang yang bukan pengembang pun dapat membuatnya.

![Bilah samping Street Map: bagian Place terbuka pada kolom kota dan tampilan tersimpannya, dengan lima bagian lain terlipat di bawahnya, semuanya digambar dari manifes](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&dark=1&filename=ov2-street-map-controls)

Alat yang menghitung nilai, seperti pengodean QR atau pembentukan bagan, menambahkan hook: fungsi siklus hidup bernama yang dipanggil runtime dengan jembatan kemampuan yang disuntikkan. Hook adalah kontrak portabilitas, bukan sandbox keamanan. Hook berjalan dalam batas waktu. Alat yang hook-nya terbukti tidak memakai variabel global halaman mengatur `isolate: true` dan berjalan di Worker. [Hook alat](/info/tool-hooks.html) memuat siklus hidup dan batas waktunya. [Model Ancaman](/info/threat-model.html) menjelaskan apa yang dibatasi dan tidak dibatasi oleh eksekutor di dalam halaman.

### 2. Alat dan aset adalah data, bukan kode yang dibundel

Aplikasi web dan Tauri mengambil katalog alat dan aset saat dimulai, menyimpannya dalam cache dan menggunakan apa yang ada di cache. Alat atau aset baru tidak memerlukan rilis aplikasi. Byte aset diperiksa dengan checksum SHA-256. `id` dan `version` aset menentukan invalidasi cache.

### 3. Jembatan kapabilitas adalah satu-satunya API yang terlihat oleh alat

Alat tidak pernah menyentuh DOM di luar templatnya, tidak pernah memanggil `fetch` secara langsung dan tidak pernah membaca sistem file. Alat memanggil metode `host.*` yang berversi. Kontraknya ditetapkan dalam `packages/core/src/host-v1.ts`, di SDK pembuat alat `@lolly-tools/core`. Pihak ketiga dapat mengembangkan dengan SDK tanpa bergantung pada engine. `engine/src/bridge/host-v1.ts` mengekspor ulang tipenya.

| API wajib | Fungsinya |
|---|---|
| `host.profile` | Detail pengguna; mengisi input di awal melalui `bindToProfile` |
| `host.assets` | Kueri katalog, resolusi aset dan pemilih milik host |
| `host.state` | Menyimpan dan memuat slot input: IndexedDB di web, sistem file di Tauri, memori di CLI |
| `host.clipboard` | Menulis teks atau gambar ke clipboard, dengan mekanisme cadangan sesuai platform |
| `host.export` | Merasterisasi atau menserialisasi target render, serta jalur transformasi file di perangkat |
| `host.log` | Pencatatan log dengan tingkat keparahan ke host |

Semua API lain bersifat opsional dan tambahan: `tokens`, `text`, `color`, `geom`, `pdf`, `compose`, `media`, `recorder` dan banyak lagi. `requires` di manifes mencantumkan API opsional yang dipanggil hook tanpa memeriksanya lebih dulu. Host yang tidak memiliki salah satunya tidak memasang alat itu. Untuk selebihnya, hook memeriksa ketersediaan fiturnya. Beberapa, seperti `recorder`, juga memerlukan kemampuan perangkat yang dideklarasikan alat. `packages/core/src/host-v1/apis.ts` mencantumkan semuanya dan [API Host](/info/host-api.html) mendokumentasikan masing-masing. Penambahan metode adalah versi minor. Penghapusan atau perubahan metode adalah versi mayor, dan v1 tetap berfungsi saat v2 dirilis.

### 4. ID aset berlaku selamanya

`lolly/logo/primary` adalah kontrak. Setelah diterbitkan, id tidak pernah berubah dan tidak pernah digunakan ulang. Perubahan byte menaikkan `version` dalam entri aset. Penggantian menetapkan `deprecated: true` dan, secara opsional, `replacedBy`. Referensi yang ada selalu dapat diresolusikan, sehingga sesi tersimpan dan tautan yang dibagikan tetap berfungsi selama bertahun-tahun.

### 5. Mode URL mendapat dukungan penuh

Setiap input dapat dinyatakan sebagai parameter URL, jadi tautan adalah file jadi:

```
https://lolly.tools/t/quote-card?quote=Six+voices,+one+room,+no+amplification.&name=Phase&layout=type
```

![Kartu kutipan dengan huruf besar: Enam suara, satu ruangan, tanpa pengeras suara, dengan kredit untuk Phase](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26full&width=1000&height=760&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&filename=aud-url-mode-qr)

Ubah sebuah parameter dan Anda mendapatkan file yang berbeda. Palet ini terdiri dari satu warna awal, harmoni dan jumlah langkah:

![Sembilan langkah pada empat hue, semuanya dibuat dari satu warna awal](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3De0521a%26harmony%3Dtetrad-4%26steps%3D9%26full&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-url-palette)

CLI membangun status URL yang sama dari argumennya dan menjalankan jalur pemrosesan yang sama, sehingga CLI tidak dapat menyimpang dari aplikasi. `engine/src/url-mode.ts` mengurai dan menserialisasi status URL. Nama yang dicadangkan (`format`, `width`, `dpi`, `c2pa`, `z` dan lainnya) tidak pernah diteruskan ke alat. [Parameter URL yang dicadangkan](/info/url-parameters.html) mencantumkan semuanya. Input aset dikirim berdasarkan `id` dan diselesaikan lewat `host.assets.get()` sebelum templat diisi.

### 6. Penyimpanan melalui jembatan

Aplikasi web memakai IndexedDB, Tauri memakai sistem file dan CLI memakai memori. Alat hanya melihat `host.state.save(slot, data)` dan `host.state.load(slot)`, tidak pernah `localStorage`. Orang dapat menyimpan beberapa sesi bernama per alat tanpa akun. Karena semua penyimpanan melewati jembatan, status itu juga portabel. `shells/web/src/data-transfer.ts` mengekspor status sebagai satu file `lolly-backup` yang dapat diimpor di instalasi lain mana pun ([Transfer data](/info/data-transfer.html)). [Sync](/info/sync.html) mengirim bundel yang sama ke penyimpanan pilihan orang tersebut.

### 7. Tag kematangan menunjukkan status alat

Setiap manifes menetapkan `status: official | community | experimental`. Galeri mengurutkan berdasarkan status. Alat eksperimental memberi watermark pada ekspornya secara default: runtime mengaktifkan watermark kecuali pemanggilnya mengirim `watermark: false`. Alat yang berjalan di perangkat dikecualikan. Proses katalog milik tim diterapkan di atas tag ini.

### 8. Tipe input ditetapkan dalam manifes

Sebuah input memiliki `type`: `text`, `longtext`, `number`, `boolean`, `color`, `select`, `asset`, `date`, `time`, `datetime-local`, `url`, `blocks`, `vector`, `table` atau `file`. Host merender kontrol untuk setiap jenis, jadi alat tidak perlu menulis kode kontrol. Input apa pun dapat memiliki `bindToProfile`. Tiga jenis yang paling penting:

- **`asset`**, dengan `filter` dan `allowUpload`, adalah jembatan ke sistem aset. `allowUpload: false` membatasi slot pada aset pustaka. Unggahan pengguna memakai jenis `AssetRef` yang sama dengan pustaka.
- **`blocks`** adalah kelompok kolom berulang yang disunting di panel samping, dipakai oleh Agenda, Wayfinding, Diagrams dan lainnya. Mengeklik blok yang sudah dirender memfokuskan barisnya.
- **`file`** menyimpan file milik pengguna di memori untuk utilitas di perangkat seperti Lolly Clean dan Lolly Pages, dan **`vector`** mengelompokkan sejumlah angka tetap menjadi satu kontrol.

### 9. Templat tidak memuat logika

Templat memakai Handlebars, sehingga orang yang bukan pengembang dapat menulisnya. `{{x}}` melakukan escape, dan `{{{x}}}` harus dipilih secara eksplisit. Logika ditulis di `hooks.js`, tempat logika itu bisa ditinjau. Banyak templat memakai `{{{` untuk markup yang dihitung hook, jadi setiap hook harus melakukan escape pada apa yang diserahkannya. Helper yang tersedia adalah `default`, `upper`, `lower`, `eq`, `markdown`, `asset`, `framing` dan `media`, serta `icsStamp`, `rfcText`, `csvCell` dan `arrow` untuk templat pendamping `.ics`, `.vcf` dan `.csv`. [Templat dan rendering](/info/tool-rendering.html) membahasnya.

### 10. Alat menggabungkan alat lain

Sebuah alat dapat menyematkan render alat lain tanpa impor antaralat. Engine menangani komposisinya. Manifes dapat mendeklarasikan `composes: [{ id, tool, inputs }]` dan menempatkan elemen anak dengan `{{asset <id>}}`. URL penyematan portabel (`https://lolly.tools/tool/<id>.svg?…`) merender elemen anak secara lokal; Lolly Design menempatkan kode QR atau grafik langsung dengan cara ini. Elemen anak SVG tetap berupa vektor dalam induk SVG atau PDF. Elemen anak merupakan hasil perantara dan tidak pernah diberi watermark atau cap. Shell yang tidak dapat merender elemen anak membiarkan slotnya kosong, dan induknya tetap dirender. [Komposisi dan overlay merek](/info/tool-composition.html) memuat detailnya.

<!--i:eti-scissors-->
## Hal yang kami pilih untuk tidak dilakukan

- **Tidak ada JavaScript bebas di templat.** Logika ditulis di `hooks.js`.
- **Tidak ada server aset yang diwajibkan.** Orang menambahkan file mereka sendiri ke Aset di aplikasi dan menyerahkan pekerjaan sebagai sesi: tautan berbagi untuk input dan pengaturan, file `.lolly` jika unggahan disertakan. Sesi yang dibagikan dapat menjadi templat di pemilih milik alat. Organisasi yang menginginkan katalog terkelola dapat memakai katalog, persetujuan dan kebijakan Lolly Work, atau mengelola paket merek di git dan meninjau perubahannya di sana.
- **Tidak ada kontrol akses yang dipaksakan.** Aplikasi terbuka bersifat publik secara default. Tag kematangan dan watermark menangani risiko bagi merek. Proses masuk organisasi, peran dan kebijakan disediakan Lolly Work jika tim menginginkannya.
- **Tidak ada database pusat.** Status pengguna tetap di setiap perangkat, dan Sync yang opsional menyalinnya ke penyimpanan pilihan orang itu, tidak pernah ke database Lolly.
- **Tidak ada jalur kode bersama antara alat dan engine.** Engine dan alat komunitas bersifat sumber terbuka. Paket merek seperti `brands/suse/` yang privat memiliki alat dan katalog sendiri dengan ketentuannya sendiri. Tidak ada alat yang mengimpor dari `engine/`.

<!--i:eti-refresh-->
## Siklus hidup satu render

Seseorang membuka `https://lolly.tools/t/qr-code?url=https://example.com&ecl=H`:

1. **Mulai.** Aplikasi web membuka IndexedDB, membangun jembatan kemampuan dan menyinkronkan katalog alat dan aset, atau memuatnya dari cache saat offline.
2. **Tentukan rute.** Path memilih tampilan alat untuk `qr-code`, dengan kueri sebagai nilai awalnya.
3. **Muat.** `loadTool` mengambil `tool.json`, memvalidasinya terhadap skema dan mengambil templat, gaya dan hook.
4. **Urai tautan.** `parseUrlState` mengubah parameter menjadi nilai input. Referensi aset seperti `?logo=lolly/logo/primary` menjadi `{ id }` yang belum diselesaikan.
5. **Mulai runtime.** `createRuntime(tool, host, initialValues)` membangun model input dari data profil, nilai default dan tautan, menyelesaikan referensi aset, memuat hook dan memanggil `onInit`.
6. **Render.** Shell berlangganan ke runtime, menggambar kontrol dari model dan menulis templat yang sudah terisi ke `#tool-canvas`.
7. **Berinteraksi.** Mengetik memanggil `runtime.setInput`, yang menerapkan batasan, memanggil `onInput`, mengisi templat lagi dan menggambar ulang.
8. **Ekspor.** **Unduh** memanggil `runtime.export(node, format)`, dan `host.export` milik shell menghasilkan filenya: raster, vektor dari penelusur DOM, PDF, dokumen atau salah satu format lain di `schemas/tool.schema.json`. Satuan fisik dikonversi per format. Metadata dan Content Credentials disematkan jika formatnya mendukung. Alat eksperimental mendapat watermark dari host, bukan dari alatnya. [Templat dan rendering](/info/tool-rendering.html) dan [Ekspor file](/info/exporting.html) membahas langkah ekspor.

![Panel ekspor yang dibuka ?options: nama dan format file, ukuran, dan tombol yang menulis file](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26filename%3Dphase-quote%26options&width=1440&height=900&dpi=192&waitMs=2200&cropSelector=%23tool-actions&walker=1&format=svg&dark=1&filename=aud-export-popup)

Siklus hidup yang sama berjalan di Tauri dan di CLI dengan DOM headless, tempat keluaran dikirim ke file atau stdout.

<!--i:eti-stamp-->
## Lisensi

Kode, termasuk `engine/`, `shells/`, `services/`, `schemas/` dan generator dokumentasi, berlisensi MPL-2.0, dalam satu repositori publik, [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly). Teks dokumentasi berlisensi CC BY-SA 4.0. Setiap paket merek memiliki ketentuannya sendiri di `NOTICE.md`: alat komunitas berlisensi MPL-2.0, dan paket SUSE yang privat adalah milik SUSE. [Tentang](/info/about.html) memuat catatan lisensi lengkapnya.
