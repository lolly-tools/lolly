# Pemindahan data: himpunan `lolly-backup`

Himpunan sandaran memindahkan pustaka peribadi yang disimpan oleh Lolly pada peranti: eksport pada satu pemasangan, bawa fail (USB, AirDrop, e-mel kepada diri sendiri atau perkongsian rangkaian) dan import pada pemasangan lain. Eksport dan import tidak memerlukan pelayan, dan sasaran boleh berada di luar talian.

Ini ialah spesifikasi format untuk orang yang membina shell, alat atau skrip bagi sandaran. Untuk memindahkan kerja anda sendiri, baca [Pindahkan kerja anda ke peranti lain](/info/find-your-work.html#move-your-work-to-another-device).

![Dua butang yang memindahkan seluruh pemasangan: Export my data menulis satu zip, Import data membacanya semula](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Dstorage-section&width=1440&height=1800&dpi=192&waitMs=2400&css=.store-move%3Ediv%3Anth-of-type%282%29%2C.store-move%3Ep%3Alast-of-type%7Bdisplay%3Anone%7D&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dmove%5D%3Esummary&walker=1&format=svg&cropSelector=%5Bdata-store-group%3Dmove%5D&dark=1&filename=pd-transfer-controls)

::: note Skop
Bungkusan mengandungi *data pengguna*, bukan alat katalog. Alat katalog dan aset katalog disegerakkan secara berasingan dan dianggap sudah ada pada peranti sasaran, paling teruk pun pada versi yang lebih tinggi. Alat yang dibuat oleh pengguna ada dalam `profile.json`. Import tidak pernah memasang atau menaik taraf alat katalog.
:::

<!--i:eti-badge-check-->
## Matlamat

- <!--i:box--> **Satu format, setiap shell.** Apl web, apl desktop dan mudah alih serta shell masa hadapan berkongsi skema sampul dan bahagian yang sama. Bahagian pilihan bergantung pada keupayaan setiap shell, dan bahagian yang tidak disokong dilaporkan. Setiap jambatan keupayaan membekalkan penyesuai storannya.
- <!--i:shieldcheck--> **Tahan sepanjang pemindahan.** Himpunan yang rosak atau terpotong semasa pemindahan gagal diimport dengan ralat dan tidak pernah dipulihkan separuh sahaja.
- <!--i:clock--> **Bertahan melampaui versi ini.** Apl lebih lama mengimport bahagian himpunan lebih baharu yang dikenalinya. Format yang memutuskan keserasian ditolak dengan teratur.
- <!--i:check--> **Selamat digabungkan.** Import ke pemasangan yang sudah digunakan tidak pernah memadamkan apa-apa yang tiada dalam himpunan.

<!--i:eti-package-->
## Sampul

Himpunan ialah `.zip` biasa. Ia kekal utuh melalui apa-apa cara pemindahan, dan sebarang alat nyahzip boleh memeriksa kandungannya.

Muat turun dinamakan mengikut pemiliknya: `LollyTools-<First>-<Last>-<YYYY-MM-DD>-<n>.zip`, contohnya `LollyTools-Ada-Lovelace-2026-06-26-1.zip`. Nama pertama dan nama akhir datang daripada profil dan dikecualikan apabila tidak ditetapkan: tanpa profil menghasilkan `LollyTools-2026-06-26-1.zip`, dan nama pertama sahaja menghasilkan `LollyTools-Ada-2026-06-26-1.zip`. Setiap nama menjadi token yang selamat untuk nama fail (huruf dan digit Unicode dikekalkan, ruang dan tanda baca dibuang, maksimum 32 aksara). `<n>` ialah urutan bagi setiap hari dan setiap peranti, jadi eksport berulang pada satu hari tidak bertembung dan kekal tersusun. `backupFilename()` dalam `data-transfer.ts` membina nama. Nama tidak mengubah kandungan zip.

| Laluan | Wajib | Kandungan |
|---|---|---|
| `manifest.json` | ya | Id format, versi, kiraan dan integriti setiap bahagian. Pembaca membaca fail ini dahulu. |
| `profile.json` | apabila ditetapkan | Rekod `me` pengguna: nama, hubungan, rujukan foto wajah dan bendera, serta folder, Tong Sampah, pelan projek, templat pengguna dan alat buatan pengguna, kegemaran, alat tersembunyi, pilihan bahasa dan emoji. Dibaca melalui `host.profile`. |
| `sessions.json` | ya | Setiap sesi yang disimpan: slot, id dan versi alat, label, imej kecil (data URL) dan data input penuh. Dibaca melalui `host.state`. Pada peranti, setiap gambar disimpan sekali mengikut cincangan baitnya, dan sandaran menulis data URL yang sama seperti binaan lama, jadi binaan lama memulihkannya tanpa perubahan. |
| `assets.json` | ya | Metadata bagi setiap aset yang dimuat naik (imej, fon, token jenama, logo, salinan muat turun yang disimpan), masing-masing menunjuk kepada baitnya di bawah `assets/blobs/`. |
| `assets/blobs/<n>.<ext>` | bagi setiap aset | Bait mentah aset, disimpan tanpa mampatan kerana kebanyakannya sudah dalam format termampat. Sambungan failnya hanya untuk rupa; jenis MIME dalam `assets.json` yang menentukan. |
| `assets/blobs/<n>.c2pa` | apabila ada | Content Credentials yang diekstrak sebagai bait binari yang tepat, dirujuk oleh `_credentialFile` dalam rekod aset. Ini bukan kunci tandatangan peranti. |
| `design-systems.json` | apabila ada | Sistem reka bentuk yang dibuat atau ditambah pada pemasangan ini, sebagai `{ active, records }`. Lihat [Peraturan import](#import-rules). |
| `file-history.json` | pilihan | Syot kilat aset berversi, laporan operasi fail yang selesai dan manifes kelompok lengkap, dengan versinya sendiri. Disediakan oleh penyesuai sandaran dalaman `fileHistory` milik shell. |
| `revision-history.json` | pilihan, sandaran manual | ID penciptaan yang stabil, titik semak yang disimpan, imej kecil dan draf pemulihan bergilir. Disediakan oleh `host.state.history.backup` jika disokong. |
| `file-history/versions/` | bagi setiap syot kilat | Bait aset terdahulu dan kelayakan yang diekstrak, sama ada aset semasa masih wujud atau tidak. |
| `file-history/results/` | bagi setiap operasi selesai | Bait output yang tepat. Fail asal yang dipilih untuk penukaran tidak disimpan atau disertakan. |
| `prefs.json` | ya | Pilihan setempat milik pengguna: `theme`, `sidebarWidth` dan kiraan aktiviti `ct-metrics`. |
| `lolly.txt` | ya | Ringkasan bungkusan yang mudah dibaca (kiraan, profil, nama fail) untuk sesiapa yang membuka zip tanpa Lolly. Dijana semula pada setiap eksport dan dikenali semasa import, jadi tidak pernah dikira sebagai bahagian yang dilangkau. Fail ini ditulis selepas peta integriti, jadi peta itu tidak merangkumi fail ini. |

::: details Cara eksport menulis zip
Eksport menulis zip satu bahagian pada satu masa (`shells/web/src/lib/zip-stream.ts`). Muat naik, hasil tersimpan dan versi aset tersimpan dibaca dalam potongan 4 MiB, tidak pernah secara keseluruhan. Hasil dan versi tersimpan disemak dahulu terhadap SHA-256 yang direkodkan. Setiap fail kemudian dibaca untuk hasil tambah semak dan ringkasan cincangan integritinya, dan zip merujuk fail di tempatnya.

Tiada apa-apa dikodkan semula. Setiap bahagian mengekalkan bait dan ringkasan cincangan tepatnya, jadi fail yang membawa Content Credentials mengekalkan bait yang diliputi oleh tandatangannya. Untuk bahagian dan masa yang sama, zip adalah serupa dengan hasil penulis dalam memori terdahulu, kecuali fail sejarah melebihi 16 MiB dimampatkan dalam cebisan. `tests/backup-streaming.test.ts` menyemak ini terhadap ringkasan cincangan rujukan yang direkodkan.

Pada pustaka sintetik 192 MiB, diukur dalam Node, penyelesaian sandaran memerlukan kira-kira 125 hingga 150 MiB selain pustaka itu, berbanding kira-kira 850 MiB bagi penulis dalam memori (`node scripts/bench-backup-finalise.ts`). Import masih membaca seluruh zip ke dalam memori.
:::

<!--i:eti-file-->
## `manifest.json`

```json
{
  "format": "lolly-backup",
  "formatVersion": 3,
  "minReader": 1,
  "app": "lolly",
  "exportedAt": "2026-06-22T09:30:00.000Z",
  "counts": { "profile": true, "sessions": 2, "userAssets": 4, "prefs": 3, "assetVersions": 1, "fileOperations": 1 },
  "integrity": {
    "profile.json": "sha256-…",
    "sessions.json": "sha256-…",
    "assets.json": "sha256-…",
    "assets/blobs/0.bin": "sha256-…",
    "file-history.json": "sha256-…",
    "file-history/versions/0.bin": "sha256-…",
    "file-history/results/0.bin": "sha256-…",
    "prefs.json": "sha256-…"
  }
}
```

| Medan | Maksud |
|---|---|
| `format` | Sentiasa `lolly-backup`. Fail tanpanya ditolak sebagai "bukan sandaran Lolly". |
| `formatVersion` | Reka letak yang digunakan untuk **menulis** himpunan ini. Dinaikkan pada sebarang perubahan pada set atau bentuk bahagian. Pembaca **tidak** menggunakan medan ini sebagai syarat penerimaan. |
| `minReader` | Versi pembaca minimum yang boleh mengimport himpunan ini **dengan selamat**. Inilah medan yang digunakan oleh pembaca sebagai syarat penerimaan. |
| `app` | Id apl yang menghasilkan himpunan, untuk diagnostik. |
| `exportedAt` | Cap masa ISO ketika himpunan dicipta. |
| `counts` | Apa yang dimasukkan oleh penulis, untuk paparan dan semakan kewajaran. |
| `integrity` | Pilihan. Memetakan setiap bahagian kecuali `manifest.json` kepada ringkasan cincangan `sha256-<base64>` gaya SRI bagi baitnya yang **tidak dimampatkan**. |

<!--i:eti-tag-->
## Dasar versi

Dua nombor versi membolehkan format berkembang tanpa meninggalkan pemasangan lama.

![Perubahan pada format himpunan sama ada bersifat tambahan, yang boleh diabaikan oleh pembaca lama, atau memutuskan keserasian, apabila import yang salah menyebabkan kerosakan. Perubahan tambahan menaikkan formatVersion dan mengekalkan minReader; perubahan yang memutuskan keserasian menaikkan formatVersion dan minReader. Pembaca mengimport apabila minReader tidak melebihi versinya sendiri.](/info/diagrams/concepts/backup-version-gate.svg)

- Pembaca mengimport bungkusan apabila `manifest.minReader` tidak melebihi versi pembacanya sendiri. Pembaca menolak, dengan mesej “needs a newer version of the app”, hanya apabila bungkusan itu memerlukan pembaca yang lebih baharu.
- Perubahan **tambahan**, seperti bahagian pilihan baharu atau medan manifes pilihan baharu, menaikkan `formatVersion` dan tidak mengubah `minReader`. Aplikasi lama masih mengimport setiap bahagian yang dikenalinya, dan bahagian yang tidak dikenali dilaporkan sebagai dilangkau, bukan digugurkan secara senyap.
- Perubahan yang **memutuskan keserasian**, apabila import yang salah merosakkan data atau bahagian pilihan menjadi wajib, menaikkan `minReader`. Aplikasi lama kemudian menolak bungkusan itu dan tidak mengimport sesuatu yang tidak dapat dikendalikannya.
- Jika bungkusan pada masa hadapan menetapkan `formatVersion` tetapi tidak menyertakan `minReader`, pembaca kembali menggunakan `formatVersion` sebagai syarat dan menganggap perubahan itu memutuskan keserasian.

::: note Panduan umum untuk pengarang
Jika setiap pembaca sedia ada masih berfungsi dengan betul apabila mengabaikan tambahan anda, perubahan itu bersifat tambahan: naikkan `formatVersion` dan biarkan `minReader`. Jika tidak, naikkan `minReader`.
:::

<!--i:eti-shield-check-->
## Integriti

Apabila `manifest.integrity` ada, pembaca menyemak SHA-256 setiap bahagian yang disenaraikan **sebelum menulis apa-apa**. Ketidakpadanan ("gagal semakan integriti") atau bahagian yang tiada ("tidak lengkap") menghentikan import, jadi tiada pemulihan separa. Ini mengesan kerosakan semasa pemindahan: AirDrop yang terpotong, get laluan e-mel yang mengekod semula lampiran, sektor USB yang rosak.

Integriti dilaksanakan setakat yang termampu. Ia ditulis hanya apabila Web Crypto tersedia (setiap konteks pelayar selamat dan Node moden), dan disemak hanya apabila kedua-dua peta dan Web Crypto ada. Himpunan tanpa peta, seperti himpunan dari sebelum integriti wujud, diimport tanpa perubahan: "tidak dapat disahkan" tidak pernah dikira sebagai "rosak".

Manifes tidak menyenaraikan dirinya sendiri mahupun `lolly.txt` yang dijana semula.

<!--i:eti-download-->
## Peraturan import

Import berjalan dalam salah satu daripada dua mod.

- **Gabung** ialah apa yang dilakukan oleh **Mengimport data…** dan penyertaan pertama Sync, **Bawa ke peranti ini**. Data pada peranti sasaran kekal, dan tiada apa-apa di luar bungkusan disentuh.
- **Ganti** ialah cara Sync memastikan peranti sentiasa sepadan. Cara ini mengambil rekod profil, pilihan, sesi, imej dan pilihan sistem reka bentuk aktif daripada salinan yang disegerakkan. Hanya item yang dipadam oleh peranti lain sejak penyegerakan terakhir dibuang. Memulihkan salinan terdahulu menyimpan peranti dahulu, kemudian menjadikan peranti sama dengan salinan itu dan membuang semua yang tiada dalam salinan. [Segerakkan peranti anda](/info/sync.html) menerangkan apa yang dilihat oleh pengguna.

Penggabungan mengendalikan setiap jenis data seperti ini:

| Data | Sudah ada pada sasaran | Hanya dalam himpunan |
|---|---|---|
| Sesi (mengikut slot) dan imej yang dimuat naik (mengikut id) | Salinan yang disimpan lebih baru dikekalkan, jadi sandaran lama tidak pernah menulis ganti kerja lebih baharu. Masa yang sama atau tidak diketahui mengekalkan salinan sasaran. | Ditambah |
| Folder | Nama dan induk sasaran dikekalkan, dan folder mendapat ahli himpunan yang belum dimilikinya. Sesi yang difailkan dalam folder pada sasaran kekal difailkan di situ. | Ditambah |
| Kegemaran (alat, aset katalog dan item Projects) | Digabungkan | Ditambah |
| Templat, templat Projects dan alat pengguna (mengikut id) | Rekod sasaran dikekalkan. | Ditambah |
| Entri Trash | Entri sasaran dikekalkan. | Ditambah, jadi item yang boleh dipulihkan pada mana-mana pemasangan masih boleh dipulihkan. Entri yang foldernya kembali digunakan pada sasaran, atau yang slot Trashnya sudah digunakan oleh sasaran, dikecualikan. |
| Medan profil lain (nama, butiran hubungan, bahasa, bendera ciri, alat tersembunyi dan tetapan lain) | Nilai sasaran dikekalkan. | Diambil apabila medan sasaran kosong |
| Keutamaan (`prefs.json`) | Nilai sasaran dikekalkan. | Ditulis apabila sasaran tiada nilainya |
| Sistem reka bentuk (mengikut id) | Rekod himpunan menggantikan rekod sasaran. | Ditambah. Pilihan aktif himpunan hanya terpakai apabila sasaran tiada sistem reka bentuknya sendiri. |
| Sejarah ciptaan | Salinan yang disimpan lebih baru kekal sebagai salinan semasa, dan yang lain disimpan sebagai draf terlindung. | Ditambah |

**Sesi tersimpan dipautkan semula kepada imejnya secara automatik.** Rujukan aset dikekalkan mengikut id. Jambatan menyelesaikan semula rujukan selepas imej dipulihkan, kerana URL `blob:` tidak bertahan selepas muat semula.

**Rekod sejarah tidak pernah berubah selepas ditulis.** Import berulang bagi versi aset dan ID operasi tidak menambah apa-apa, dan ID yang sudah digunakan untuk bait atau sejarah yang berbeza ditolak, bukan ditulis ganti. Mengimport semula aset semasa yang sama mengekalkan versinya, dan aset semasa yang berubah mesti mempunyai versi yang berbeza.

**Sejarah penciptaan mempunyai beberapa peraturan lagi.** Ciptaan yang slotnya digunakan oleh peranti sasaran untuk ciptaan lain ditambah sebagai ciptaan berasingan, dan ciptaan dalam Tong Sampah peranti sasaran kekal di situ. Bagi id titik semak yang digunakan untuk kandungan berbeza pada peranti sasaran, kandungan peranti sasaran dikekalkan. Arkib yang gagal semakannya sendiri menghentikan import sebelum sebarang profil, sesi, aset atau pilihan berubah, dan import berulang yang sama tidak menambah storan.

**Ringkasan melaporkan apa yang berlaku.** Setiap import mengembalikan `profile`, `sessions`, `userAssets`, `prefs`, `skipped` dan `failedAssets`.

- `failedAssets` mengira aset yang dimuat naik yang tidak dapat dipulihkan, contohnya kerana storan peranti penuh.
- `skipped` mengira bahagian daripada penulis yang lebih baharu yang tidak dikenali oleh binaan ini. Aplikasi menunjukkan kiraannya (“… · N item lebih baharu dilangkau”).
- Dengan sejarah fail, ringkasan menambah `assetVersions`, `fileOperations`, `fileBatches` dan `failedHistory`. Storan yang habis atau konflik ID kekal boleh menyebabkan pemulihan separa, dan aplikasi kemudian meminta pengguna menyimpan sandaran sumber.
- Dengan sejarah penciptaan, ringkasan menambah `revisions` dan `recoveryDrafts`, yang hanya mengira apa yang ditambah oleh import ini, serta `added`, `kept`, `replaced`, `copies` dan `hidden` untuk cara setiap ciptaan digabungkan. `skippedCheckpoints` mengira titik semak yang idnya digunakan untuk kandungan berbeza pada peranti sasaran, dan `historyLeftOut` mengira titik semak dan draf lama yang tidak muat dalam ruang sejarah peranti.
- Import ganti menambah `removed` dan `failedRemovals`.

Pemulihan bukan satu transaksi merentas stor profil, sesi, aset dan sejarah. Penyegerakan awan **tidak** memajukan semakan yang telah diterapkannya selepas pemulihan separa atau yang tidak disokong, jadi salinan itu kekal tersedia untuk dicuba semula.

<!--i:eti-unlink-->
## Apa yang tidak dipindahkan

- **Cache katalog** (metadata dan blob aset yang dimuat turun, indeks alat), yang disegerakkan semula oleh peranti sasaran.
- **Alat katalog dan aset katalog**, yang dianggap sudah ada pada peranti sasaran. Token jenama, fon dan logo yang ditambah oleh pengguna ialah aset pengguna dan turut disertakan.
- **URL `blob:` dan URL objek**, yang dijana semula oleh jambatan semasa dimuatkan.
- **Fail asal penukaran, pajakan pelaksanaan yang aktif dan rahsia akses atau tandatangan pada mesin itu.** Semua ini bukan sejarah mudah alih. Hasil yang disimpan ialah salinan, dan tidak bermaksud fail sumber asalnya telah disandarkan.
- **Pembilang urutan eksport**, iaitu pembilang harian untuk penamaan muat turun dalam `localStorage` (`lolly-export-seq`). Pembilang ini tidak dimasukkan ke dalam `PREF_KEYS`, jadi tidak pernah ada dalam bungkusan.

Meter storan menunjukkan pembahagian yang sama. Saved sessions, My images dan File results & versions dimasukkan ke dalam berkas. Cache aset, pratonton alat dan pin luar talian boleh dibina semula dan tidak dipindahkan.

![Meter storan membahagikan data peranti ini kepada kategori bernama, dengan Saved sessions dan My images dijejak secara berasingan daripada Asset cache, di sini pada pemasangan baharu yang setiap kategorinya masih kosong](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=1440&height=1600&dpi=192&waitMs=2600&format=svg&css=%5Bdata-store-group%3Dmove%5D%2C.storage-actions%2C.store-selbar%7Bdisplay%3Anone%7D&cropSelector=.store-meter&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&dark=1&filename=ce-storage-categories)

<!--i:eti-building-->
## Data organisasi dengan Lolly Work

Bungkusan ini menyandarkan pustaka peribadi peranti. Bungkusan bukan sandaran bagi instans **Lolly Work**. Akaun organisasi, dasar akses, projek kongsi, versi katalog, kelulusan, tugas render dan rekod audit disimpan oleh perkhidmatan itu. Sambung semula dan log masuk untuk mendapatkan semula akses kepada kerja kongsi. Mengimport bungkusan peribadi tidak memberikan akses itu.

Pengendali menyandarkan, menyimpan dan memadamkan data pelayan mengikut panduan Lolly Work sendiri: [Sandaran dan pemulihan](/info/work-operations.html#backup-and-restore) dan [Storan dan kitar hayat data Lolly Work](/info/work-data-lifecycle.html). Mengosongkan atau mengeksport peranti tidak menjalankan mana-mana operasi pelayan itu.

<!--i:eti-monitor-->
## Merentas cangkerang

`data-transfer.ts` membaca dan menulis hanya melalui jambatan keupayaan (`host.profile`, `host.state`, `host.assets`) dan keutamaan `localStorage` yang dikongsi. Modul yang sama membaca dan menulis sampul sepunya di web serta dalam apl desktop dan mudah alih, melalui IndexedDB atau storan sistem fail. Bahagian sejarah pilihan hanya muncul apabila penyesuainya tersedia. Import melaporkan bahagian yang tidak disokong sebagai dilangkau. Suit tanpa antara muka menguji bahagian sepunya dengan jambatan dalam memori, dan transaksi sejarah juga mempunyai ujian dalam pelayar sebenar.

Dua cangkerang berada di luar jaminan itu:

- **CLI sekali jalan** tidak mempunyai apa-apa untuk dieksport: keadaannya berada dalam memori dan bertahan untuk satu panggilan sahaja.
- **TUI** menyimpan keadaan dalam `~/.lolly` (sesi, folder, profil). Paparan Profile menulis arkib sandarannya sendiri yang lebih ringkas: `saved-state/<slot>.json` bagi setiap sesi serta `profile.json` dan `folders.json`, tanpa manifes, tanpa `formatVersion` atau `minReader` dan tanpa peta integriti. Pembaca format ini menolak arkib itu sebagai “not a Lolly backup”, walaupun namanya serupa (`lolly-backup-<stamp>.zip`). Menyatukan kedua-duanya ialah jurang yang diketahui.

<!--i:eti-clock-->
## Belum mudah alih

Jenis data mudah alih yang baharu boleh disertakan kemudian sebagai bahagian tambahan (`formatVersion` baharu, `minReader` yang sama). Sistem reka bentuk sudah disertakan dengan cara ini, sebagai `design-systems.json` bersama aset penggunanya.

Dua nama dikhaskan untuk data yang belum ada dalam bungkusan:

- **`tokens.json`** akan mengandungi dokumen token reka bentuk [W3C DTCG](https://tr.designtokens.org/format/) dengan kumpulan, set dan temanya, iaitu format yang [diimport dan dieksport oleh Penpot](https://help.penpot.app/user-guide/design-systems/design-tokens/). Token jenama milik pengguna sudah ada dalam `assets.json` sebagai aset `user/tokens/brand`, dan token sesebuah sistem reka bentuk ada dalam rekodnya.
- **`penpot/`** dikhaskan untuk fail Penpot yang dibaca masuk, atau subset yang berkaitan dengan Lolly, yang dipaparkan sebagai alat.

<!--i:eti-history-->
## Bahagian sejarah

Kedua-dua bahagian sejarah adalah pilihan dan mempunyai versi sendiri.

::: details Sejarah penciptaan (v3)
Sandaran manual daripada pemasangan web yang mempunyai sejarah penciptaan menyertakan `revision-history.json`, dengan skemanya sendiri `{ version: 1, documents, revisions, recoveries }`. Fail ini mengandungi ID yang disimpan, syot kilat input kanonik, cap versi, pratonton raster dan draf penulis yang berasingan. Sejarah juga menyimpan pratonton SVG pada peranti; pratonton itu tidak masuk ke dalam arkib, jadi setiap pembaca format ini menerima fail itu. Apabila arkib tidak menyertakan gambar semasa sesuatu sesi, gambar itu dimasukkan ke dalam baris `sessions.json` sesi tersebut, sebagai data URL dalam `thumb`, dan pemulihan mengembalikan gambar itu kepada keadaan sesi tersebut. Binaan sebelum 1.2.2 melangkau baris itu, sebagaimana binaan itu melangkau setiap baris yang disertakan dalam arkib, dan memulihkan sesi tanpa gambar. Penyesuai sejarah menangkap sesi semasa dan kepalanya dalam satu transaksi baca, dan `sessions.json` menggunakan syot kilat semasa yang sama untuk pembaca lama.

Pemulihan menyemak SHA-256 muatan dan bilangan bait, identiti unik, hubungan dokumen dan semakan terkini, susur galur, cap masa, jenis pratonton dan had sebelum mengkomit arkib dalam satu transaksi. Rujukan induk yang dipadatkan mungkin tiada. Kerja semasa sedia ada tidak pernah diganti secara senyap: apabila sesuatu ciptaan berada di kedua-dua belah, pihak yang tidak dikekalkan sebagai semasa menjadi draf terlindung.

Arkib mempunyai had pemindahan 384 MiB. Had storan dikuatkuasakan tanpa memendekkan titik semak yang disimpan. Eksport menulis `revision-history.json` dan `sessions.json` sedikit demi sedikit, dengan bait yang sama seperti yang diberikan oleh satu `JSON.stringify`, jadi keseluruhan teks fail tidak pernah berada dalam memori. Fail sejarah yang melepasi had digugurkan sebaik sahaja had itu dilepasi dan selepas itu hanya dikira. Arkib kemudian dibuat semula tanpa titik semak automatiknya yang paling lama, dan ringkasan eksport mengiranya sebagai `checkpointsLeftOut`, atau arkib itu ditolak.

Cangkerang tanpa keupayaan ini memulihkan sesi biasa dan melaporkan bahagian sejarah sebagai dilangkau. Sejarah sistem fail asli kekal tidak disokong sehingga penyesuainya menyediakan transaksi sejarah yang berkekalan. Tetamu dalam kolaborasi peribadi tidak mempunyai sejarah berkekalan atau arkib pemulihan.

Penyegerakan petikan peribadi tidak menyertakan sejarah penciptaan. Menerapkan petikan pada dokumen setempat yang mempunyai sejarah menyimpan keadaan kerja sebelumnya sebagai draf pemulihan berasingan dan membatalkan token tulis mana-mana penyunting yang terbuka. Titik semaknya yang tidak boleh diubah kekal pada peranti. Ini melindungi sejarah setempat semasa penggantian petikan. Ia tidak menggabungkan sejarah peranti yang serentak.

Rujukan aset dalam sejarah dikekalkan, tetapi render masih mengambil aset daripada pustaka yang sedia ada pada peranti destinasi. Arkib ini belum menjamin bait aset lama yang tepat atau render alat lama. Bait versi aset dan hasil fail ada dalam bahagian sandarannya sendiri.
:::

::: details Versi yang disimpan dan hasil fail (v2)
Bahagian sejarah yang bersifat pilihan mengandungi `{ version: 2, assetVersions: [...], operations: [...], batches: [...] }`, dan pembaca juga menerima bentuk history-v1 terdahulu tanpa kelompok. Setiap syot kilat memberikan ID aset yang stabil dan versi yang tepat, masa simpannya, panjang bait dan SHA-256 heksadesimal, serta rekod aset yang `_file` dan `_credentialFile` pilihannya menunjuk kepada bahagian binari. Operasi mengandungi fakta fail asal, permintaan, laporan, cap masa dan `_file` hasil jika ada. Nama backend storan, pemegang OPFS dan pajakan pelaksanaan tidak disertakan. Pembaca yang hanya menyokong history v1 menolak versi sejarah baharu sebelum mengimport, jadi keahlian kelompok tidak pernah digugurkan secara senyap.

Manifes kelompok merekodkan setiap sumber yang dipilih sebelum pemprosesan, termasuk fail yang tidak pernah dibaca, ahli yang dibatalkan, kegagalan menempah ruang hasil dan kerja yang terganggu. Setiap ahli mempunyai ID operasi yang stabil, rujukan dan fakta sumber, nama output yang diminta dan laporan akhir. Sumber yang belum dibaca mempunyai fakta yang dinyatakan, bukan cincangan yang direka-reka. Import mengesahkan identiti ahli dan keselarasannya dengan mana-mana laporan operasi yang disertakan. Laporan Lolly Batch kekal tersedia selepas hasil individu dibuang, tetapi resit tidak bermaksud bait outputnya masih disimpan.

- **Pengesahan dahulu.** Setiap rekod sejarah, laporan dan fail rujukan yang diketahui disahkan sebelum sebarang penulisan import profil atau aset. Bait yang tiada dan SHA-256 yang tidak sepadan menyebabkan kegagalan walaupun sampul tiada peta integriti. Bukti kelayakan yang diekstrak kekal sebagai tatasusunan bait, termasuk import daripada penulis lama yang menyerikannya sebagai objek berkunci angka.
- **Kerja yang sedang berjalan.** Operasi yang sedang berjalan menjadi rekod terganggu dalam sandaran, dengan laporan kegagalan dan tanpa hasil. Pemulihan tidak pernah memulakan semula kerja latar belakang atau mengimport pajakan aktif. Mencuba semula bermakna memilih fail asal sekali lagi, yang disemak dengan SHA-256 yang direkodkan apabila tersedia.
- **Storan.** Hasil yang dipulihkan mengkomit bait dan metadatanya bersama-sama dalam IndexedDB. Hasil baharu biasa menggunakan OPFS apabila tersedia, dengan IndexedDB sebagai sandaran. Operasi aktif sedia ada tidak pernah diganti oleh import.
- **Had sandaran.** Eksport menstrim bait ini ke dalam arkib, tetapi pemulihan masih menyahzip seluruh sandaran dalam memori, jadi hadnya kekal: **256 MiB muatan sejarah**, **4 MiB metadata sejarah**, paling banyak **100 operasi**, **100 kelompok** dan **2,000 petikan**. Eksport menolak sejarah yang terlalu besar atau tidak lengkap secara jelas dan tidak pernah meninggalkannya secara senyap. Muat turun versi dan hasil penting satu demi satu sebelum membuang salinan setempat yang lebih lama. Had ini bukan jaminan penggunaan memori puncak yang diukur untuk telefon.
- **Bajet setempat.** Sejarah hasil setempat mempunyai bajet 512 MiB dan had 100 rekod. Petikan aset mempunyai bajet 512 MiB yang berasingan dan paling banyak 20 versi terdahulu bagi setiap aset, dan bait bukti kelayakan yang diekstrak dikira dalam bajet itu. Pemulihan mematuhi had ini dan tidak pernah menyingkirkan data pengguna sedia ada secara senyap.
- **Metadata kelompok.** Metadata kelompok setempat mempunyai bajet 4 MiB yang berasingan, paling banyak 100 manifes dan 20 ahli bagi setiap kelompok. Ahli yang belum selesai menempah kapasiti metadata, dengan had laporan 32 KiB bagi setiap ahli. Ini ialah bajet logik, bukan jaminan ruang cakera pelayar: kegagalan kuota sebenar ditunjukkan, dan laporan dalam memori kekal boleh dimuat turun. Mencuba semula ahli kelompok mencipta kelompok baharu tanpa menulis ganti laporan lama. Membuang rekod kelompok tidak membuang bait hasil individu atau aset pustaka.
- **Hasil dalam pustaka.** Hasil penukaran boleh ditambah ke pustaka tanpa penormalan atau pengekodan semula, dengan cincangan sumber dan output serta hubungan operasi dilampirkan. Penambahan berulang menggunakan semula salinan yang tidak berubah, dan salinan yang disunting tidak pernah ditulis ganti. Imej raster boleh memulakan dokumen Lolly Design baharu, yang menggunakan ID aset pustaka semasa. Penguatkuasaan pin versi tepat di seluruh masa jalan dan laluan URL Lolly Design ialah kerja berasingan. Hasil SVG, HTML, PDF dan ZIP disimpan sebagai aset fail legap, bukan dinaik taraf menjadi kandungan interaktif atau vektor yang dipercayai.
- **Tempat orang melihatnya.** **Convert → Recent file operations** menunjukkan penggunaan sejarah, laporan, muat turun dan pengurus versi, yang juga mencari versi terdahulu aset pustaka yang dipadamkan. Memulihkan petikan mencipta versi semasa baharu dan mengekalkan petikan yang dipilih. **Settings → Preferences → Storage** mengira hasil dan versi secara berasingan daripada cache yang boleh dibuang.
- **Pembersihan.** Pembersihan fail sementara yang dilakukan secara jelas hanya membuang bait milik operasi yang tidak dirujuk. Rekod semasa melindungi failnya, dan fail OPFS terbaharu mempunyai tempoh kelonggaran satu jam. Hasil tersimpan dan petikan aset tidak dikosongkan secara automatik.

Pembaca lama masih menerima sampul v2 (`minReader: 1`) dan memulihkan bahagian yang dikenalinya, dan mengira bahagian sejarah yang tidak disokong sebagai dilangkau. Pemulihan sejarah penuh memerlukan shell dengan penyesuai `fileHistory`, yang bersifat dalaman kepada shell dan bukan keupayaan `HostV1` yang boleh digunakan oleh alat. Pemulihan sebenar antara dua peranti diuji oleh pagar Chromium setempat. Pemulihan pada aplikasi desktop, iOS dan Android yang dipasang masih menunggu penerimaan berasingan.
:::

<!--i:eti-code-->
## Rujukan

- Modul: `shells/web/src/data-transfer.ts` (`exportBackup`, `importBackup`, `BACKUP_FORMAT`, `BACKUP_FORMAT_VERSION`, `BACKUP_READER_VERSION`; penama `backupFilename()` adalah dalaman).
- Ujian kontrak: `tests/data-transfer.test.ts`, meliputi perjalanan pergi balik, penggabungan, integriti, keserasian ke hadapan dan sekatan pembaca.
- Ujian kontrak sejarah: `tests/file-history-backup.test.ts`, `tests/file-batch-history.test.ts` dan `tests/file-result-library.test.ts`. Penerimaan pelayar: `tests/file-history.browser.test.ts`, `tests/file-batch-history.browser.test.ts` dan `tests/file-result-reuse.browser.test.ts`.
- Permukaan jambatan yang digunakan: `host.profile`, `host.state` dan `host.assets`; lihat [Host API](/info/host-api.html).
