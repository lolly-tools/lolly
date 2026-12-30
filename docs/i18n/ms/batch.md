# Lolly Batch dan Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** membuat banyak versi daripada satu reka bentuk, misalnya poster bagi setiap bandar. **Lolly Multi-edit** membuat satu perubahan, misalnya tarikh baharu, pada beberapa reka bentuk yang disimpan.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Buat banyak versi satu reka bentuk

::: steps
- <!--i:eti-image--> **Pilih reka bentuk.** Dalam panel Eksport sesuatu alat, tekan **Make many versions**, atau buka [Lolly Batch](/#/batch) dan pilih templat.
- <!--i:eti-table--> **Isi barisnya.** Taip, tampal sel daripada hamparan atau tekan **Import CSV**.
- <!--i:eti-eye--> **Lihat satu baris.** Tekan ikon mata di sebelah templatnya.
- <!--i:eti-download--> **Tekan Render.** Setiap baris dimuat turun dalam satu `.zip`.
:::

![Helaian Batch dengan empat sijil, satu nama pada setiap baris](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

Untuk kempen merentas saluran, saiz dan bahasa, gunakan [Content Matrix dan Campaign Factory](/info/content-factory.html).

::: details Isi baris daripada Excel, Google Sheets atau Airtable
- **Tampal** satu blok sel, atau import fail `.csv` atau `.xlsx`. Import itu menambah baris atau menggantikan kelompok.
- **Sambungkan helaian** dengan **Lagi tindakan**, kemudian **Connect sheet**, untuk Google Sheets, Airtable atau buku kerja.
- **Lajur**, di bawah grid, menunjukkan lebih banyak input. Butang **Fill** pada lajur mengisi seluruh lajur, dan **Token reka bentuk** di situ menghubungkan warna atau saiz dengan token ([Hubungkan banyak dokumen sekali gus](/info/token-workflows.html#link-many-documents-at-once)).
- Jika anda menampal ke dalam sel yang mempunyai tetapan eksport, Lolly bertanya input yang diisi oleh setiap lajur.
:::

::: details Tetapkan nama fail, format dan saiz
**Tetapan eksport**, di sebelah **Render**, mengandungi nama fail ZIP, format lalai, unit dan DPI. Anda juga boleh mengeksport baris sebagai CSV di situ, atau menghantarnya ke helaian cetak.

Buka **Lajur** untuk memberi setiap baris lebar, tinggi, unit dan DPI sendiri. Baris yang mempunyai format, saiz atau nama fail sendiri tidak menggunakan nilai lalai.
:::

::: details Memilih baris dan sel
- **Baris.** Tandakan satu baris, atau Shift-klik kotak semak kedua untuk memilih julat. Kotak semak paling atas memilih halaman itu, dan **Select all *N* rows** menambah halaman lain. Kemudian gunakan **Apply to selected**, **Edit input**, **Pendua**, **Alih keluar**, **Export selected CSV** atau **Print selected rows**. **Undo remove** mengembalikan baris terakhir yang dialih keluar.
- **Sel.** Seret, Shift-klik atau gunakan kekunci Shift+Anak panah. **Salin sel** (Ctrl+C atau Command+C) menyalinnya untuk hamparan. Satu nilai yang ditampal mengisi setiap sel yang dipilih.
- **Kekunci.** Enter menyunting sel. Shift+Space memilih barisnya. Ctrl+A atau Command+A memilih setiap sel pada semua halaman, atau setiap baris jika ditekan pada kotak semak. Escape mengosongkan pilihan.
:::

::: details Simpan kelompok, atau buka folder sebagai baris
**Sesi** menyimpan setiap baris grid sebagai satu kelompok dalam Projek. **Folders…**, dalam menu yang sama, membuka folder Projek dengan satu baris bagi setiap karya yang disimpan.
:::

::: details Gunakan tetapan yang sama sekali lagi
Selepas muat turun, **Make another** dalam panel Eksport memberikan dua pilihan. **Same settings with a different file** mengekalkan tetapan output. **A different use for this piece** membuka reka bentuk dalam Batch untuk mengubah saiz atau formatnya.

Untuk menyimpan persediaan dalam Batch, pilih baris dan buka **Lagi tindakan → Saved setups**, atau tekan **Alt+Shift+R**. Persediaan menyimpan versi templat, format, saiz, unit, DPI dan tetapan yang anda tandakan, tanpa kandungannya. **Pin** menyimpan sehingga sepuluh persediaan di sebelah sepuluh yang terkini.

**Apply to selected** menunjukkan nama fail, saiz dan sampel sebelum anda merender. Jika satu baris gagal, **Cuba lagi** merender semula yang asal. Untuk menggunakan pembetulan, sunting baris itu dan pilih **Review corrected row**.
:::

::: details Batch, atau Render folder
Untuk merender semula karya yang disimpan tanpa grid, pilih karya itu dalam Projek dan pilih **Render pilihan**, atau pilih **Render folder** ([Cari sesuatu yang anda simpan](/info/find-your-work.html#find-something-you-saved)).
:::

### Mulakan daripada rakaman

Jadikan ceramah atau temu bual sebagai kad petikan dan audiogram.

1. Pilih **Lagi tindakan**, kemudian **Start from a recording**, dan pilih fail audio atau video.
2. **Main** setiap petikan dan tandakan yang hendak disimpan.
3. Pilih **Quotes**, **Audiograms** atau kedua-duanya, kemudian **Tambah**. Setiap petikan menjadi satu baris.

Semak nama dan nombor, kerana pengecaman pertuturan mungkin tersilap dengar.

::: details Saiz fail, model pertuturan dan Content Credentials
Lolly mencari petikan pada peranti anda. Kali pertama dijalankan, model pertuturan dimuat turun. Fail sehingga 250 MB boleh digunakan. Anak panah pada petikan menggerakkan permulaan dan penghujungnya satu perkataan setiap kali.

Baris Quote membiarkan nama penutur kosong untuk anda isi. Baris Audiogram mempunyai kapsyen dan dirender sebagai MP4, dan klip bunyinya disimpan ke aset anda.

Selagi **Content Credentials** ditandakan, setiap klip dan audiogram [merekodkan rakaman asalnya](/info/exporting.html#content-credentials-c2pa). Dalam terminal, gunakan [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).
:::

### Colourway dan tema bagi setiap baris

Beri setiap baris skema warnanya sendiri, atau terang dan gelap, dalam lajur `_themes` pada CSV. Contohnya, `{"":"dark","colourway":"beach"}`. Grid belum mempunyai kawalan untuk ini. Baris daripada karya yang disimpan mengekalkan pilihan yang disimpan bersama karya itu.

::: details Sel kosong, ralat dan terminal
Sel kosong atau `{}` menggunakan tetapan lalai sistem reka bentuk. Sel yang tidak dapat dibaca oleh Lolly disenaraikan sebagai isu, dan barisnya menggunakan tetapan lalai.

Dalam terminal, `lolly batch rows.csv --document=card.json` membaca lajur yang sama.

- Lajur `theme` menerima satu nama, seperti `beach` atau `dark`. Nama yang tiada dalam sistem reka bentuk menghentikan kelompok sebelum sebarang fail ditulis.
- `--theme=<name>` atau `--_themes=<json>` terpakai pada setiap baris. Sel baris itu sendiri digunakan dahulu.
- `--export=<format>` atau `--format=<format>` menetapkan format setiap baris. Sel `format` baris itu sendiri digunakan dahulu.
- `--themes` tidak berfungsi dengan kelompok, kerana flag itu menulis satu fail bagi setiap tema.
:::

### Bahasa untuk setiap baris

Alat yang mempunyai kata-katanya sendiri, seperti Certificate, boleh mempunyai lajur `language` dengan kod seperti `de`, `ja` atau `ar`. Kata-kata dan tarikhnya kemudian ditulis dalam bahasa itu. Bahasa Arab dan Urdu dibaca dari kanan ke kiri. Sel kosong menggunakan bahasa aplikasi, dan bahasa tanpa terjemahan dicetak dalam bahasa Inggeris.

### Terjemahkan baris

1. Tandakan baris dan tekan **Translate**.
2. Pilih bahasa. Setiap baris mendapat satu salinan bagi setiap bahasa.
3. Buka **Exceptions**. Betulkan draf dalam helaian, atau tekan **Accept**.

Chrome dan Edge pada komputer menulis draf pada peranti anda, dan teks anda tidak dihantar ke mana-mana. Dalam pelayar lain, salinan itu mengekalkan teks asal untuk diterjemahkan oleh orang.

::: details Apa yang diterjemahkan, dan bekerja dengan penterjemah
Kali pertama sesuatu bahasa digunakan, bahasa itu dimuat turun ke pelayar.

Pautan, `{{placeholders}}`, nama dalam medan nama baris dan nama dalam bilik **Writing** sistem reka bentuk anda kekal seperti asal. Jadual di dalam baris, dan lapisan Design tanpa medan bernama, mengekalkan teks asal.

**Exceptions** menyenaraikan draf yang belum diterima oleh sesiapa, nombor yang berubah dan teks yang terpotong atau terlalu kecil. Senarai ini tidak menemui teks yang menutupi perkara lain, jadi lihat juga pratontonnya.

Untuk penterjemah, tekan **Translate** sekali lagi dan pilih **Eksport**. Penterjemah mengisi lajur terjemahan dalam CSV, dan **Import** memasukkan teks itu ke dalam baris yang sepadan.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Sunting beberapa reka bentuk tersimpan bersama

1. Dalam **Projek**, pilih dua hingga lapan reka bentuk yang disimpan dan pilih **Sunting bersama**. Dalam Batch, pilih baris dan pilih **Edit side by side**.
2. Ubah input di bawah **Dikongsi**. Setiap reka bentuk yang mempunyai input itu berubah.
3. Klik kad untuk mengubah reka bentuk itu sahaja.
4. Tekan **Simpan semua**, atau **Muat turun semua** untuk satu `.zip`.

Setiap kad mengekalkan skema warnanya sendiri dan rupa terang atau gelapnya sendiri.

::: details Input kongsi, satu reka bentuk dan langkah papan kekunci
- **Dikongsi** mengandungi input yang sama pada dua reka bentuk atau lebih. Dua reka bentuk daripada satu alat berkongsi setiap input.
- Setiap reka bentuk mempunyai kad berlipat sendiri dengan input lain, format, saiz dan **Muat turun**.
- Klik teks, harga atau logo pada reka bentuk untuk pergi ke inputnya. **Alt+Klik** pergi ke input yang sama di bawah **Dikongsi**.
- **Alt+ArrowUp** dan **Alt+ArrowDown** berpindah ke medan yang sama pada reka bentuk sebelumnya atau seterusnya.
- **Tapis input…** menapis setiap kad sekali gus. **Tindakan input**, di bawah **Dikongsi**, menghubungkan token reka bentuk dalam setiap reka bentuk.
- **Halaman** menyelak reka bentuk yang mempunyai beberapa halaman. **Play / Pause** dan garis masa menjalankan setiap video bersama-sama.
:::

::: details Had
- Lolly Multi-edit membuka sehingga lapan reka bentuk. Untuk lebih banyak, pilih **Sunting sebagai helaian** dalam Projek untuk membukanya sebagai baris dalam Batch.
- Pautan `#/multi` hanya berfungsi pada peranti anda sendiri. Anda tidak boleh berkongsi pautan itu.
- Folder tidak dibuka dalam Multi-edit. Bar carian tidak merangkumi Multi-edit.
:::

<!--i:eti-map-pin-->
## Ke mana selepas ini

- [Eksport fail](/info/exporting.html)
- [Templat](/info/templates.html)
- [Cari dan pulihkan kerja anda](/info/find-your-work.html)
