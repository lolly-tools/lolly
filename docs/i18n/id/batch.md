# Lolly Batch dan Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** membuat banyak versi dari satu desain, misalnya satu poster untuk setiap kota. **Lolly Multi-edit** membuat satu perubahan, misalnya tanggal baru, di beberapa desain tersimpan.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Buat banyak versi dari satu desain

::: steps
- <!--i:eti-image--> **Pilih desain.** Di panel Ekspor sebuah alat, tekan **Make many versions**, atau buka [Lolly Batch](/#/batch) dan pilih templat.
- <!--i:eti-table--> **Isi barisnya.** Ketik, tempel sel dari spreadsheet atau tekan **Impor CSV**.
- <!--i:eti-eye--> **Lihat satu baris.** Tekan ikon mata di samping templatnya.
- <!--i:eti-download--> **Tekan Render.** Semua baris diunduh dalam satu `.zip`.
:::

![Lembar Batch dengan empat sertifikat, satu nama di setiap baris](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

Untuk kampanye di berbagai kanal, ukuran dan bahasa, gunakan [Content Matrix dan Campaign Factory](/info/content-factory.html).

::: details Isi baris dari Excel, Google Sheets atau Airtable
- **Tempel** satu blok sel, atau impor file `.csv` atau `.xlsx`. Impor bisa menambah baris atau mengganti seluruh batch.
- **Hubungkan sheet** lewat **Aksi lainnya**, lalu **Connect sheet**, untuk Google Sheets, Airtable atau buku kerja.
- **Kolom**, di bawah grid, menampilkan lebih banyak input. Tombol **Fill** pada sebuah kolom mengisi seluruh kolom, dan **Token desain** di sana menautkan warna atau ukuran ke sebuah token ([Tautkan banyak dokumen sekaligus](/info/token-workflows.html#link-many-documents-at-once)).
- Jika Anda menempel ke sel yang memiliki pengaturan ekspor, Lolly bertanya input mana yang diisi oleh setiap kolom.
:::

::: details Atur nama file, format dan ukuran
**Pengaturan ekspor**, di samping **Render**, memuat nama file ZIP, format default, satuan dan DPI. Di sana Anda juga bisa mengekspor baris sebagai CSV, atau mengirimnya ke lembar cetak.

Buka **Kolom** untuk memberi setiap baris lebar, tinggi, satuan dan DPI sendiri. Baris yang memiliki format, ukuran atau nama file sendiri tidak memakai nilai default.
:::

::: details Memilih baris dan sel
- **Baris.** Centang sebuah baris, atau Shift-klik kotak centang kedua untuk memilih rentang. Kotak centang teratas memilih satu halaman, dan **Select all *N* rows** menambahkan halaman lainnya. Lalu gunakan **Apply to selected**, **Edit input**, **Duplikat**, **Hapus**, **Export selected CSV** atau **Print selected rows**. **Undo remove** mengembalikan baris terakhir.
- **Sel.** Seret, Shift-klik atau gunakan Shift+tombol panah. **Salin sel** (Ctrl+C atau Command+C) menyalinnya untuk spreadsheet. Satu nilai yang ditempel mengisi semua sel yang dipilih.
- **Keyboard.** Enter mengedit sel. Shift+Spasi memilih barisnya. Ctrl+A atau Command+A memilih semua sel di semua halaman, atau semua baris jika ditekan dari kotak centang. Escape menghapus pilihan.
:::

::: details Simpan batch, atau buka folder sebagai baris
**Sesi** menyimpan semua baris di grid sebagai satu batch di Proyek. **Folders…**, di menu yang sama, membuka folder Proyek dengan satu baris untuk setiap karya tersimpan.
:::

::: details Pakai lagi pengaturan yang sama
Setelah mengunduh, **Make another** di panel Ekspor memiliki dua pilihan. **Same settings with a different file** mempertahankan pengaturan keluarannya. **A different use for this piece** membuka desain di Batch untuk mengubah ukuran atau formatnya.

Untuk menyimpan pengaturan di Batch, pilih baris dan buka **Aksi lainnya → Saved setups**, atau tekan **Alt+Shift+R**. Pengaturan yang disimpan memuat versi templat, format, ukuran, satuan, DPI dan pengaturan yang Anda centang, tanpa kontennya. **Pin** menyimpan hingga sepuluh pengaturan di samping sepuluh yang terbaru.

**Apply to selected** menampilkan nama file, ukuran dan contoh sebelum Anda merender. Jika sebuah baris gagal, **Coba lagi** merender ulang yang asli. Untuk memakai koreksi, sunting barisnya dan pilih **Review corrected row**.
:::

::: details Batch atau Render folder
Untuk merender ulang karya tersimpan tanpa grid, pilih karya itu di Proyek lalu pilih **Render pilihan**, atau pilih **Render folder** ([Temukan karya yang Anda simpan](/info/find-your-work.html#find-something-you-saved)).
:::

### Mulai dari rekaman

Ubah ceramah atau wawancara menjadi kartu kutipan dan audiogram.

1. Pilih **Aksi lainnya**, lalu **Start from a recording**, dan pilih file audio atau video.
2. **Putar** setiap bagian dan centang yang ingin disimpan.
3. Pilih **Quotes**, **Audiograms** atau keduanya, lalu **Tambah**. Setiap bagian menjadi satu baris.

Periksa nama dan angka, karena pengenalan ucapan bisa salah dengar.

::: details Ukuran file, model ucapan dan Content Credentials
Lolly menemukan bagian-bagiannya di perangkat Anda. Penggunaan pertama mengunduh model ucapan. File hingga 250 MB dapat dipakai. Panah pada sebuah bagian menggeser awal dan akhirnya kata demi kata.

Baris Quote mengosongkan nama pembicara untuk Anda isi. Baris Audiogram memiliki teks keterangan dan dirender sebagai MP4, dan klip suaranya disimpan ke aset Anda.

Selama **Content Credentials** dicentang, setiap klip dan audiogram [mencatat rekaman asalnya](/info/exporting.html#content-credentials-c2pa). Di terminal, gunakan [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).
:::

### Colourway dan tema per baris

Beri setiap baris colourway sendiri, atau terang dan gelap, di kolom `_themes` pada CSV. Misalnya, `{"":"dark","colourway":"beach"}`. Grid belum memiliki kontrol untuk ini. Baris dari karya tersimpan mempertahankan pilihan saat karya itu disimpan.

::: details Sel kosong, kesalahan dan terminal
Sel kosong atau `{}` memakai nilai default sistem desain. Sel yang tidak dapat dibaca Lolly dicantumkan sebagai masalah, dan barisnya memakai nilai default.

Di terminal, `lolly batch rows.csv --document=card.json` membaca kolom yang sama.

- Kolom `theme` menerima satu nama, seperti `beach` atau `dark`. Nama yang tidak ada di sistem desain menghentikan batch sebelum ada file yang ditulis.
- `--theme=<name>` atau `--_themes=<json>` berlaku untuk semua baris. Sel milik baris itu sendiri dipakai lebih dulu.
- `--export=<format>` atau `--format=<format>` mengatur format semua baris. Sel `format` milik baris itu sendiri dipakai lebih dulu.
- `--themes` tidak berfungsi dengan batch, karena menulis satu file untuk setiap tema.
:::

### Bahasa untuk setiap baris

Alat yang memiliki kata-kata sendiri, seperti Certificate, dapat memiliki kolom `language` dengan kode seperti `de`, `ja` atau `ar`. Kata-kata dan tanggalnya lalu memakai bahasa itu. Bahasa Arab dan Urdu dibaca dari kanan ke kiri. Sel kosong memakai bahasa aplikasi, dan bahasa tanpa terjemahan ditulis dalam bahasa Inggris.

### Terjemahkan baris

1. Centang barisnya dan tekan **Translate**.
2. Pilih bahasanya. Setiap baris mendapat salinan untuk setiap bahasa.
3. Buka **Exceptions**. Perbaiki draf di sheet, atau tekan **Accept**.

Chrome dan Edge di komputer menulis drafnya di perangkat Anda, dan teks Anda tidak dikirim ke mana pun. Di browser lain, salinannya tetap berisi teks asli untuk diterjemahkan oleh orang.

::: details Apa yang diterjemahkan, dan bekerja dengan penerjemah
Penggunaan pertama sebuah bahasa mengunduh bahasa itu ke browser.

Tautan, `{{placeholders}}`, nama di kolom nama pada baris dan nama di ruang **Writing** pada sistem desain Anda tidak diubah. Tabel di dalam baris, dan layer Design tanpa kolom bernama, tetap memakai teks asli.

**Exceptions** mencantumkan draf yang belum diterima siapa pun, angka yang berubah, dan teks yang terpotong atau sangat kecil. Daftar ini tidak menemukan teks yang menutupi hal lain, jadi lihat juga pratinjaunya.

Untuk penerjemah, tekan **Translate** lagi dan pilih **Ekspor**. Penerjemah mengisi kolom terjemahan di CSV, dan **Impor** memasukkan teksnya ke baris yang sesuai.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Sunting beberapa desain tersimpan bersama

1. Di **Proyek**, pilih dua hingga delapan desain tersimpan dan pilih **Edit bersama**. Di Batch, pilih baris lalu pilih **Edit side by side**.
2. Ubah sebuah input di bagian **Dibagikan**. Semua desain dengan input itu ikut berubah.
3. Klik sebuah kartu untuk mengubah desain itu saja.
4. Tekan **Simpan semua**, atau **Unduh semua** untuk satu `.zip`.

Setiap kartu mempertahankan colourway sendiri dan tampilan terang atau gelapnya sendiri.

::: details Input bersama, desain tunggal dan langkah keyboard
- **Dibagikan** memuat input yang dimiliki bersama oleh dua desain atau lebih. Dua desain dari satu alat berbagi semua input.
- Setiap desain memiliki kartu lipatnya sendiri dengan input lain, format, ukuran dan **Unduh**.
- Klik teks, harga atau logo pada sebuah desain untuk membuka inputnya. **Alt+Klik** membuka input yang sama di **Dibagikan**.
- **Alt+ArrowUp** dan **Alt+ArrowDown** berpindah ke kolom yang sama di desain sebelumnya atau berikutnya.
- **Filter input…** mempersempit semua kartu sekaligus. **Aksi input**, di bagian **Dibagikan**, menautkan token desain di semua desain.
- **Halaman** menelusuri desain yang memiliki beberapa halaman. **Play / Pause** dan linimasa menjalankan semua video bersamaan.
:::

::: details Batasan
- Lolly Multi-edit membuka hingga delapan desain. Untuk lebih banyak, pilih **Edit sebagai sheet** di Proyek untuk membukanya sebagai baris di Batch.
- Tautan `#/multi` hanya berfungsi di perangkat Anda sendiri. Anda tidak bisa membagikannya.
- Folder tidak terbuka di Multi-edit. Bilah pencarian tidak mencakup Multi-edit.
:::

<!--i:eti-map-pin-->
## Ke mana selanjutnya

- [Ekspor file](/info/exporting.html)
- [Templat](/info/templates.html)
- [Temukan dan pulihkan karya Anda](/info/find-your-work.html)
