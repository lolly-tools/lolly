# Ekspor file

Tekan **Ekspor**, pilih format dan tekan **Unduh**. Lolly membuat filenya di perangkat Anda.

![Poster peta jalan Brisbane dalam colourway Beach, dengan panel ekspor terbuka di samping posternya: nama file, format, ukuran dan catatan colourway](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Ekspor dalam empat langkah

::: steps
- <!--i:eti-upload--> **Tekan Ekspor** Tombolnya ada di sisi kiri pil **Ekspor | Simpan**. Di ponsel, gunakan tombol **Ekspor**.
- <!--i:eti-file--> **[Pilih format](#pick-a-format)** Menunya ada di samping nama file.
- <!--i:eti-crop--> **[Atur ukuran](#size-and-print-units)** Gunakan piksel untuk layar dan milimeter untuk cetak.
- <!--i:eti-download--> **Tekan Unduh** Lalu [temukan filenya](/info/find-your-work.html#find-a-file-you-downloaded) di folder unduhan Anda.
:::

Buka salah satu contoh ini dan ekspor salinannya.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Pilih format

| Untuk | Pilih |
|---|---|
| Layar, pesan atau slide | **PNG** |
| Halaman, atau apa pun yang Anda cetak | **PDF** |
| Logo yang harus tetap tajam pada ukuran apa pun | **SVG** |

::: figure exporting-format-chooser
Format untuk setiap penggunaan.
:::

::: details Semua format dan kegunaannya
- **PNG**, **JPG**: gambar untuk aplikasi apa pun. File JPG lebih kecil, dan PNG tidak kehilangan kualitas
- **WebP**, **AVIF**: gambar yang lebih kecil untuk situs web
- **SVG**: logo atau gambar pada ukuran apa pun. Efek yang tidak dapat digambar SVG dimasukkan sebagai gambar piksel
- **EMF**: gambar vektor untuk PowerPoint, Word atau Google Drawings, dengan teks yang bisa disunting
- **EPS**, **EPS (CMYK)**: gambar vektor untuk Illustrator atau percetakan
- **DXF**: garis potong untuk pemotong laser, plotter vinil atau mesin CNC
- **PDF**: halaman yang tercetak pada ukuran sebenarnya
- **Print PDF**, **Print TIFF**: file CMYK untuk mesin cetak
- **PowerPoint**, **Word**, **OpenDocument**: slide dan dokumen yang bisa disunting orang lain
- **Penpot**, **InDesign IDML (static subset)**: tata letak untuk dibuka di Penpot atau InDesign
- **MP4**, **WebM**: video
- **GIF**, **APNG**, **WebP animasi**: gambar bergerak tanpa suara
- **Animated SVG**: gambar vektor bergerak yang berulang pada ukuran apa pun (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: linimasa Lolly Design untuk alat Lottie atau Premiere
- **MP3**, **WAV**, **M4A**, **Opus**: suara tanpa gambar
- **SRT**, **VTT**: takarir untuk pemutar video
- **TTML**, **SCC**: [takarir untuk siaran](#broadcast-captions)
- **HTML**: email, tanda tangan email, halaman web atau animasi yang diputar di browser
- **MD**, **TXT**: teks biasa
- **ICS**, **VCF**: acara kalender atau kartu kontak
- **CSV**, **JSON**: data untuk dipakai lagi
- **SCORM (LMS)**: [kursus pelatihan](#scorm-course-packages)
- **ICO**: favicon atau ikon aplikasi dalam beberapa ukuran
- **ZIP**: beberapa file sekaligus, seperti [email beserta gambarnya](/info/create/email.html)

[Semua format yang dapat dibuka dan dibuat Lolly](/info/formats.html) memuat satu kartu untuk setiap format.
:::

::: details Teks dalam bahasa lain
Jika sebuah font di sistem desain Anda memiliki hurufnya, SVG dan PDF menggambarnya sebagai outline. Jika tidak ada font yang memilikinya, Lolly memakai [font cadangan](/info/fallback-fonts.html), dan panel ekspor menunjukkan font yang mana.

Teks yang tidak dicakup font mana pun menjadi gambar di PDF, EPS atau WMF, dan kata-katanya tidak dapat dipilih atau dicari. Di SVG, kata-katanya tetap berupa teks. Panel ekspor mencantumkan aksaranya. Tambahkan font dengan huruf itu agar kata-katanya tetap menjadi teks vektor.
:::

::: details Alat di dalam desain
Kotak gambar di Lolly Design dapat menampilkan alat lain, seperti bagan. Bagan itu tetap vektor di SVG dan PDF, dan menjadi piksel di PNG, JPG dan WebP. File HTML, Markdown dan TXT tidak menyertakan alat yang disematkan.
:::

### Transparansi

Centang **Transparent background** di panel ekspor. PNG, WebP, AVIF, SVG, APNG dan WebP animasi mempertahankan transparansinya, dan GIF mempertahankan tepi yang tegas. JPG dan PDF selalu memiliki latar belakang.

<!--i:eti-crop-->
## Ukuran dan satuan cetak

Atur lebar, tinggi dan satuannya. Untuk `mm`, `cm`, `in`, `pt` atau `pc`, Anda juga mengatur **DPI**, yang awalnya 300. Ini halaman A4:

![Baris dimensi diatur ke 210 kali 297 mm, dengan field DPI ditampilkan karena satuannya fisik](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Untuk gambar yang lebih detail, gunakan lebar dan tinggi yang lebih besar atau DPI yang lebih tinggi.

::: details Yang dilakukan setiap format dengan ukuran cetak
- **PDF:** halaman dengan ukuran persis itu.
- **PNG, JPG, WebP dan TIFF:** jumlah piksel untuk ukuran itu pada DPI yang Anda atur, dengan resolusi tercatat di file.
- **SVG:** satuan cetak, dengan viewBox piksel.

Alat tanpa kolom ukuran mengekspor pada ukuran pikselnya sendiri.
:::

<!--i:eti-stamp-->
## Cetak

Printer kantor memerlukan **PDF**. Percetakan memerlukan **Print PDF**, yang berformat CMYK. Centang **Marks & bleed** untuk menambahkan bleed, tanda potong dan bilah warna, lalu atur bleed dalam milimeter.

::: details Profil cetak, tinta hitam dan tanda cetak
**Profil** mengatur standar cetaknya. Default-nya **Coated FOGRA39**, dan FOGRA51, SWOP serta GRACoL ada di menu yang sama. Warna sistem desain yang memiliki nilai tinta sendiri mempertahankan nilai itu. Warna lain dikonversi melalui profil FOGRA39 milik Lolly, atau melalui profil Anda sendiri jika Anda memilih baris **Embed**-nya. FOGRA51, SWOP dan GRACoL memakai konversi standar.

Abu-abu dan hitam hanya dicetak pada pelat hitam, sehingga huruf kecil tercetak bersih. Teks hitam ditimpakan di atas warna di bawahnya, sehingga sedikit pergeseran di mesin cetak tidak meninggalkan tepi putih.

**Print TIFF** berisi piksel CMYK untuk percetakan yang meminta TIFF. Print TIFF dan **EPS (CMYK)** memakai profil cetak yang sama.

**Detail stempel** mencetak tanggal, alat dan nama Anda di margin. Nama dengan huruf yang tidak dimiliki font margin, seperti Arab atau Tionghoa, digambar sebagai gambar.
:::

::: details PDF multihalaman dan handout catatan
Booklet dan alat serupa membuat PDF dengan sampul depan, halaman sebanyak yang diperlukan isinya dan sampul belakang, dalam ukuran A4, US Letter atau A5. File ini memakai RGB dan tidak memiliki tanda potong atau bleed. Di Lolly Design, centang **Handout catatan** untuk mendapat satu halaman tegak bagi setiap slide beserta catatan pembicaranya.
:::

::: details Tinta spot sebagai process
Sistem desain dapat memberi sebuah warna tinta spot, seperti warna Pantone atau HLC. **Print PDF** mencetak warna itu pada pelat tersendiri. Di Lolly Demo, setiap warna memiliki tinta spot kecuali Sugar, Daylight dan Void.

Untuk file empat warna, centang **Cetak spot ink sebagai process** di kartu **Profil**. Setiap tinta spot lalu dicetak dengan sian, magenta, kuning dan hitam, memakai nilai CMYK dari sistem desain. Warna tanpa nilai CMYK dikonversi melalui profil cetak. Kotak ini tidak dicentang secara default. Kotak ini hanya muncul untuk **Print PDF**, dan hanya jika sistem desainnya memiliki tinta spot.

Finishing, seperti foil, emboss, spot varnish atau die cut, tetap memiliki pelat sendiri meskipun kotak itu dicentang.

**Print TIFF** dan **EPS (CMYK)** tidak memiliki pelat spot, jadi setiap tinta dicetak sebagai process. Finishing tercetak di file itu sebagai bentuk hitam, dan kartu **Sebelum Anda mengekspor** melaporkan kesalahan.

Di tautan, gunakan `_spots=process`. Di baris perintah, gunakan `--spots=process`. [Selengkapnya tentang _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details Finishing dari karya
Kartu **Finishing** menambahkan pelat untuk foil, spot UV, emboss, deboss atau soft touch ke **Print PDF**. Pilih finishingnya, lalu seluruh karya, bagian terangnya, bagian gelapnya atau satu warna. **Threshold** mengatur kecerahan tempat pelat dimulai, dari 0 (hitam) hingga 100 (putih). Untuk satu warna, nilai yang lebih tinggi mencakup lebih banyak warna serupa.

Karyanya tercetak tanpa perubahan dan pelatnya ditimpakan di atasnya. Percetakan yang tidak dapat memakai pelat itu melihat hitam pekat sebagai gantinya. Pelat meluas ke area bleed, dan tidak mencakup bagian karya yang tembus pandang. Jika tidak ada bagian karya yang cocok, file tidak memiliki pelat finishing.

Kartu ini awalnya diatur ke **Tidak ada**. Sistem desain juga dapat menandai sebuah warna sebagai finishing, dan satu file dapat memiliki keduanya. Alat Finish Preview menampilkan finishing di atas gambar sebelum Anda memesan cetakan.

Di tautan, gunakan `_finish=foil:dark:50`. [Hasil siap cetak](/info/url-export.html#print-ready-output) memuat semua opsinya.
:::

::: details Pemeriksaan sebelum dan sesudah ekspor
**Sebelum Anda mengekspor** adalah kartu di bagian bawah panel. Kartu ini menunjukkan ukuran dan bleed, cakupan tinta, jumlah pelat dan jumlah halaman. Kartu ini tidak pernah menghentikan ekspor. Lolly Design selalu menampilkannya, dengan [pemeriksaannya sendiri](/info/design.html#before-you-export). Untuk pemeriksaan cetak, aktifkan **Preflight cetak** di **Pengaturan → Opsi tambahan**. Preflight cetak nonaktif secara default, dan deployment Lolly Work dapat mengaktifkannya untuk para anggotanya.

**Setelah Anda mengekspor**, Lolly membaca file jadinya dan membandingkannya dengan pilihan Anda: format, ukuran, panjang, transparansi, CMYK, HDR, Content Credentials dan kata sandi. Panel mencantumkan setiap perbedaan. Baris perintah menulis daftar lengkapnya dengan [`--export-report`](/info/cli-rendering.html).

`lolly preflight` [menghitung pelat dan memeriksa pekerjaan cetak](/info/cli-automation.html#preflight-an-export-lolly-preflight) di terminal.
:::

::: details Pemeriksaan aksesibilitas PDF dari baris perintah
Untuk PDF, `--export-report` juga mencantumkan 32 pemeriksaan aksesibilitas. Hasilnya lulus, gagal, tidak berlaku atau perlu diperiksa orang. Enam pemeriksaan selalu memerlukan orang: urutan baca, kontras warna, kedipan, skrip, batas waktu dan tautan berulang.

Daftar ini tidak membuktikan bahwa sebuah PDF memenuhi PDF/UA atau dapat dipakai dengan teknologi bantu. Uji filenya dengan pembaca layar. File yang memerlukan kata sandi dicantumkan sebagai belum diperiksa. Untuk memeriksa PDF yang Anda terima, lepas filenya ke [Lolly Verify](/#/verify).
:::

::: details Biaya dari daftar tarif
Kartu biaya dapat menghitung harga pekerjaan cetak dari **rate card**, yaitu daftar harga berformat JSON dari percetakan Anda. Aplikasi tidak memiliki tombol untuk memuatnya. Daftar itu berasal dari katalog sebuah deployment, atau dari ekstensi opsional yang diaktifkan oleh pengelola instalasi sendiri. Tanpa rate card, harga tidak ditampilkan. Di baris perintah, gunakan `--rate-card=<file.json>`.

Setiap baris adalah tarif percetakan Anda dikalikan jumlah dari Lolly, seperti `4 plate × €35.00`. Totalnya menunjukkan siapa yang menerbitkan tarif itu dan tanggalnya.

- Jika sebuah baris tidak memiliki harga, **tidak ada total**.
- Jika sebuah jumlah adalah angka maksimum, subtotalnya bertuliskan **up to**.
- Setelah tarif kedaluwarsa, Anda hanya melihat jumlahnya sampai Anda menekan **Tetap gunakan tarif ini**.
- Saat Anda membuka sebuah **tautan**, harga tetap tersembunyi sampai Anda memintanya di perangkat itu.

Kartu ini tidak menjadi bagian dari file, dan hanya percetakan Anda yang dapat memberi penawaran harga.
:::

<!--i:eti-pen-->
## File yang tetap dapat disunting di tempat lain

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda dan alat lain mengekspor PowerPoint, dengan satu slide untuk setiap halaman. Rekan Anda dapat menyunting teks dan bentuknya serta mengambil gambarnya.

![Panel ekspor dengan PowerPoint dipilih: satu slide per halaman, teks dan bentuk tetap dapat disunting](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details Yang tetap bisa disunting di PowerPoint
- **Teks** menjadi kotak teks dengan font, ukuran, warna, ketebalan dan perataan yang sama.
- **Logo dan ikon** adalah gambar SVG. Di PowerPoint, pilih **Convert to Shape** untuk menyuntingnya.
- **Gambar** tetap terpisah pada resolusi penuh. Gambar yang dipangkas mempertahankan bagian yang tersembunyi. Filter atau pembauran menjadi bagian dari gambar.
- **Latar belakang, garis tepi dan garis** menjadi bentuk. Lingkaran, elips dan bentuk pil dari Lolly Design tetap berupa bentuk.

Tata letaknya mendekati aslinya. Filter atau mask yang rumit menjadi gambar. Semua slide mengikuti ukuran halaman pertama.

Untuk membawa presentasi ke Lolly, lihat [Rebrand presentasi](/info/rebrand.html) atau [Impor desain](/info/design-import.html).
:::

::: details Penpot
Sebagian besar alat yang mengekspor SVG juga mengekspor file **Penpot** (`.penpot`). Di Penpot, pilih sebuah proyek dan **Import**. Jika Anda menghubungkan Penpot ke Lolly, **Kirim ke Penpot** mengimpor filenya untuk Anda.

- Teks, bentuk, jalur, gradien dan gambar tetap bisa disunting.
- Warna atau font dari sistem desain Anda adalah token yang tertaut. Ubah tokennya dan setiap bentuk yang memakainya ikut berubah.
- Seluruh desain menjadi sebuah komponen di panel Assets.
- Ilustrasi yang rumit atau kanvas langsung menjadi gambar.

Setiap bingkai dari Lolly Design menjadi papan di Penpot. Warna, tipografi dan token sistem desain juga ikut masuk. Untuk membawa kembali token yang berubah, impor filenya di [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument dan InDesign
**Lolly Doc Studio** mengekspor **Word** (DOCX) dan **OpenDocument** (ODT) dengan paragraf dan judul yang bisa disunting. File Word memakai font dan warna teks sistem desain serta ukuran halaman yang Anda pilih.

**Lolly Design** mengekspor **InDesign IDML (static subset)**: teks, persegi panjang, oval dan gambar PNG atau JPEG, dengan satu spread untuk setiap artboard. Di InDesign, periksa tautan gambar, font dan pelilitan teksnya. Efek, animasi, teks yang mengalir antarkotak dan bentuk yang tidak didukung menghentikan ekspor, dan sebuah laporan mencantumkannya. Untuk karya jadi, kirim PDF.
:::

::: details Linimasa: dotLottie dan Premiere
Dari linimasa Lolly Design, **dotLottie** membuat animasi yang bisa disunting di alat Lottie. [Animasi Lottie](/info/sequence-editor.html#lottie-animations) mencantumkan apa yang dipertahankan file itu. **Premiere XML + media** mengemas klip dan media aslinya untuk Premiere. Lihat [Pertukaran Premiere XML](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (paket kursus)
Aktifkan **Pelatihan dan kursus** di **Pengaturan → Opsi tambahan**. Lalu pilih **Ekspor kursus** di sebuah alat, atau untuk folder atau pilihan di Proyek. Di Lolly Design, pilih **SCORM (LMS)** dan tekan **Unduh**.

1. Periksa isi dan urutannya.
2. Pilih halaman diam, video, audio atau unduhan untuk setiap sumber, lalu tambahkan teks pelajaran dan deskripsi.
3. Lihat pratinjau kursusnya.
4. Pilih Website, SCORM 1.2, SCORM 2004 4th Edition atau target xAPI eksperimental, lalu unduh ZIP-nya.

Peserta harus mengonfirmasi setiap pelajaran wajib dan memilih Finish. Paketnya tidak memerlukan akun Lolly. Letakkan ZIP Website di host web, atau impor ZIP LMS tanpa mengubahnya, dan uji di sana sebelum Anda membagikan kursusnya. [Buat kursus](/info/training-creators.html) memuat panduan lengkapnya.
:::

### DXF (file potong)

Pemotong laser, plotter vinil dan mesin CNC membaca DXF. Desain Street Map seluruhnya berupa stroke, jadi setiap jalan menjadi jalur potong.

::: showcase
![Render Street Map Paris dalam tinta di atas warna krem - seni garis murni, sehingga setiap garis tetap utuh saat diteruskan ke pemotong](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Paris sebagai tujuh jalur potong.
:::

::: details Yang tidak disertakan dalam file DXF
Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map dan Wordmark mengekspor DXF dalam format AutoCAD R12, dengan outline dalam milimeter. Teks menjadi outline. Setiap warna menjadi warna AutoCAD Color Index terdekat, yang sering menentukan operasi mesin potongnya.

Foto atau area dengan filter tidak memiliki jalur potong, jadi ekspor melewatkan area itu dan memperingatkan Anda. Gunakan SVG atau PDF untuk mempertahankan gambar. Teks yang tidak dicakup font mana pun, termasuk [font cadangan](/info/fallback-fonts.html), menghentikan ekspor dengan pesan yang mengutip teksnya.
:::

<!--i:eti-film-->
## Gerak dan suara

### Video

Pilih **MP4** atau **WebM**, lalu atur **Durasi**. **Mulai setelah** memberi jeda sebentar sebelum merekam, agar font dan animasi sudah siap.

![Pengaturan waktu untuk ekspor animasi: Start after, Duration, Motion blur dengan Shutter angle-nya dan Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

Untuk presentasi, buka menu Presentasikan di Lolly Design dan pilih **Ekspor slide sebagai video**.

::: details Kualitas, codec, takarir dan musik
- **Kualitas** memiliki Smaller file, Seimbang dan Best quality. **Lanjutan** memuat **Codec**, **Frame rate**, **Mode rate** dan **Enkoder**.
- **Motion blur** (Off, Draft quality, Standard atau High) mengaburkan gerakan cepat dan membuat ekspor lebih lambat. **Sudut rana** mengatur kadarnya.
- **Rekam langsung** merekam pratinjau di layar Anda secara real time, jika browser mendukungnya.
- **Takarir** menambahkan **Trek tertanam**, atau **Sidecar .vtt + .srt** di samping video.
- **Audio track** menambahkan musik yang berulang atau berhenti bersama klip, dengan fade dan pengaturan level. **Duck to** menurunkan musik selama klip bersuara.
- **Slide** masing-masing diputar selama waktunya sendiri, atau selama **Durasi** jika tidak memiliki waktu. Transisi slide diputar sebagai dissolve.

Jika browser tidak dapat membuat MP4 atau WebM, tautan yang meminta salah satunya memberi Anda yang lain. Jika rekaman panjang kehilangan frame atau durasi, panel ekspor menunjukkan perubahannya. Di tautan, gunakan `vq`, `codec`, `fps`, `seconds` dan `wait` ([Parameter URL](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details Animasi yang diputar di browser
**HTML** dari dokumen Lolly Design berwaktu, atau dari Snippet, adalah satu file dengan kontrol putar, geser posisi dan suara. Font, gambar dan suara ada di dalamnya, dan file itu bisa diputar offline. Film dengan beberapa scene juga memiliki menu. Sekuens dengan video, Lottie atau klip 3D belum bisa diekspor sebagai HTML, jadi ekspor sebagai video.
:::

::: details Gambar diam dari komposisi berwaktu
Gambar diam dari linimasa [Sekuens](/info/sequence-editor.html) adalah frame di posisi playhead. Pindahkan playhead ke momen yang Anda inginkan, lalu ekspor.

Untuk beberapa gambar diam, atur **Bingkai** di samping ukuran, hingga 64. Lolly membagi sekuens menjadi bagian yang sama panjang dan mengambil bagian tengah masing-masing.

::: figure exporting-contact-sheet
Empat frame dari satu sekuens.
:::

PNG, JPG, WebP dan SVG disimpan dalam ZIP: `<name>-01.png`, `-02.png` dan seterusnya. PDF memiliki satu halaman untuk setiap gambar diam. Di tautan, gunakan [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Takarir untuk siaran
Captions juga mengekspor **TTML** dan **SCC**, dengan kata dan waktu yang sama seperti file SRT dan VTT.

- **TTML** memakai IMSC1.1 Text Profile dengan satu region di tengah bawah. Format ini tidak memiliki warna, font atau posisi untuk setiap takarir.
- **SCC** berisi takarir CEA-608 pop-on di kanal 1, pada 29,97 frame per detik dengan timecode drop-frame. Setiap takarir dilipat pada 32 kolom dan memiliki paling banyak 15 baris. Karakter di luar set CEA-608 menghentikan ekspor, dan pesannya menunjukkan karakter itu. Takarir yang tidak sempat dimuat tepat waktu mulai beberapa frame terlambat.

Lolly tidak menulis takarir roll-up atau paint-on. SCC belum diperiksa di alat siaran atau dekoder perangkat keras, jadi uji sebuah file di sistem Anda sendiri lebih dulu.
:::

### Gambar animasi

Pilih **GIF** untuk chat dan email. Format ini bisa diputar di mana saja, tetapi warnanya sedikit. **APNG** dan **WebP animasi** memiliki warna penuh dan transparansi. Tidak satu pun memiliki suara.

### Audio

Lolly Audiogram merekam suara Anda, atau memakai klip yang Anda tambahkan, dan menyimpan **MP3**, **WAV**, **M4A** atau **Opus**. Memangkas WAV tanpa kompresi, dengan volume tidak berubah dan tanpa fade, mempertahankan sampel aslinya.

<!--i:eti-copy-->
## Banyak file sekaligus

| Anda punya | Gunakan |
|---|---|
| Tabel dengan satu baris untuk setiap file | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) membuat ZIP berisi file jadi |
| Karya tersimpan di Proyek | **Render pilihan** atau **Render folder** |
| Satu perubahan untuk beberapa desain | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) membukanya berdampingan |

::: details Alat dengan beberapa halaman
Booklet, Print Sheet, Lolly Doc Studio dan Lolly Markdown Slides mengekspor PNG, JPG, WebP dan SVG sebagai satu file per halaman, dalam ZIP. Print Sheet mempertahankan lembar penuh dan tanda potongnya pada DPI yang Anda atur. Battlecards, di folder sumber terbuka `community`, mengubah setiap baris tabel menjadi satu halaman dalam satu PDF.
:::

<!--i:eti-palette-->
## Warna dan HDR

File untuk layar memakai sRGB dan file untuk cetak memakai CMYK. Kartu **HDR** membuat warna merek dan teks putih Anda lebih terang di layar HDR, sementara area gelap tetap gelap. Kartu ini nonaktif secara default.

::: details HDR (warna cerah)
Kartu ini muncul untuk PNG, JPG, AVIF, TIFF, MP4 dan WebM. Ada empat penggeser: **Putih** (titik paling terang, 400 hingga 2000 nit), **Reach** (seberapa jauh cahayanya masuk ke rentang nada), **Dark lift** (`0` menjaga area gelap tetap gelap) dan **Fokus** (kekayaan warna).

Cahayanya terlihat di Preview, Quick Look dan Safari di perangkat Apple, atau di Chrome pada monitor HDR. Di layar SDR, filenya tampak normal.

::: warning Banyak platform menghapus HDR
Platform yang menyimpan salinan baru dari unggahan Anda bisa membuat gambarnya gelap atau pudar. Gunakan HDR di layar atau situs yang Anda kendalikan.
:::

Di tautan, gunakan `hdr=1`, atau `hdr=1600-60-0-50` untuk Putih, Reach, Dark lift dan Fokus. Di [baris perintah](/info/cli.html), `--hdr=1` berfungsi untuk PNG dan JPG. Untuk mempertahankan file asli HDR saat Anda menyunting, lihat [Penyuntingan warna luas dan HDR](/info/hdr-editing.html). [Selengkapnya tentang hdr](/info/url-parameters.html#more-on-hdr) mencantumkan isi setiap file.
:::

::: details Profil warna
- **PNG dan JPG:** sRGB, dengan profil tersemat.
- **TIFF:** sRGB tanpa kompresi.
- **Print PDF:** CMYK, dengan standar cetak di output intent-nya.
- **Print TIFF:** piksel CMYK, dengan standar cetak di metadata dan tanpa profil tersemat.
- **SVG:** sRGB.
- **EMF dan EPS:** RGB perangkat. **EPS (CMYK)** memakai CMYK perangkat.
- **DXF:** AutoCAD Color Index.

Kedua format TIFF memerlukan komputer, karena browser ponsel tidak dapat menampilkannya.

SVG, EPS dan DXF mengubah teks menjadi outline. EMF mempertahankan teks yang dapat disunting Office dan Google Slides, kecuali Anda mencentang **Font outline**. Di PDF vektor, teks yang menjadi outline tetap bisa dicari dan disalin. Di tautan, gunakan [`_text`](/info/url-parameters.html#the-file) untuk memilih. [Warna di dalam engine](/info/colour-engine.html) menjelaskan cara Lolly mengolah warna.
:::

::: details PDF/X-4 dan profil cetak Anda sendiri
Untuk Print PDF yang memenuhi PDF/X-4, muat profil CMYK Anda sendiri dan pilih baris **Embed**-nya di kartu **Profil**. Profil FOGRA39 bawaan mengonversi warna tetapi tidak disematkan, karena versinya lebih baru daripada yang diterima PDF/X-4. Karya RGB yang tidak dapat dikonversi, **Detail stempel** atau kata sandi **Kuat** juga membuat file tidak dapat menyatakan diri sebagai PDF/X-4. [Kapan Print PDF dinyatakan sebagai PDF/X-4](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4) memuat rinciannya.
:::

<!--i:eti-badge-check-->
## Yang dicatat di dalam file

Lolly menambahkan catatan tentang cara file dibuat. Buka **Klaim konten** di panel ekspor untuk melihatnya dan hapus centang catatan yang tidak Anda inginkan.

::: figure exporting-what-travels
Setiap catatan, default-nya dan parameter tautannya.
:::

::: details Pilih lisensi untuk karya Anda
**Lisensi** awalnya *None (all rights reserved)*. Anda dapat memilih CC0 1.0, Public Domain Mark 1.0 atau lisensi Creative Commons 4.0 (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND atau BY-NC-ND). Nama dan tautan lisensinya masuk ke metadata file dan Content Credential-nya. Lolly tidak memeriksa atau menegakkan ketentuannya. Pilihan ini disimpan bersama dokumen. Di tautan, gunakan `licence=`. Alat Claim memiliki kolom lisensinya sendiri.
:::

::: details Asal-usul & watermark
**Metadata.** Jika formatnya memiliki kolom untuk itu, file memuat perangkat lunak, sumber, nama alat dan baris kredit Anda. Tidak ada yang diunggah.

**Cap DRAFT.** Alat eksperimental mencetak cap yang terlihat. Hapus centang **Include DRAFT stamp** untuk menghilangkannya.

**Lolly Imprint.** Watermark tak terlihat ini aktif secara default di PNG, JPG, JPEG XL, WebP, AVIF, TIFF dan BMP, serta di gambar yang dibuat Lolly ke dalam file PDF atau PowerPoint. Watermark ini tidak pernah ditambahkan ke gambar milik Anda. Watermark ini tahan terhadap kompresi ulang, sehingga [Lolly Verify](/#/verify) masih dapat mengenali salinannya. Ini sebuah petunjuk dan tidak membuktikan dari mana sebuah gambar berasal. Tidak ada data pribadi di dalamnya. Hapus centang **Lolly Imprint**, atau gunakan `imprint=0`. Ketahanannya di AVIF yang dikodekan ulang belum diukur. [Cara kerja Imprint](/info/what-verify-checks.html#the-lolly-imprint)

**Kredensial tahan lama.** Watermark kedua ini memakai format TrustMark, yang dapat dibaca alat lain. Fitur ini nonaktif secara default, karena mengunduh model satu kali dan membuat setiap ekspor lebih lambat. Fitur ini berfungsi untuk PNG, JPG, WebP, AVIF dan TIFF di aplikasi web. Gunakan `durable=1` di tautan.
:::

::: details Catatan sistem desain
File mencatat sistem desain, versi terbitannya dan [colourway](/info/colourways.html), seperti *Records: Acme · Colourway: Beach*. Kartu **Sistem desain** di **Klaim konten** menampilkan kata-kata persisnya sebelum Anda mengekspor, dan Lolly Design mencantumkannya di bagian *Embedded in exports*. Hapus centang kartu itu untuk menghilangkan catatannya. Nama sistem desain bisa berupa nama klien, jadi baca dulu kata-katanya.

Deskripsinya juga memuat colourway: *"Made with https://lolly.tools : Chart (Beach colourway)"*. Pilihan terang atau gelap tidak dicatat.

[Lolly Verify](/#/verify) menampilkan catatan ini sebagai **Sistem desain**. *Recreate with these settings* membuka lagi alatnya dengan versi dan colourway yang sama. Jika perangkat ini tidak memiliki sistem desain itu, alat terbuka dengan sistem desain Anda yang aktif.

Proses berikut tidak menyertakan catatannya: Lolly Batch, folder yang diekspor dari Proyek dan koleksi 3D, serta di aplikasi terminal, batch CSV, ekspor Projects dan tampilan yang merender semuanya. Ekspor satu file dari alatnya untuk mencatat sistem desain.

Di tautan, gunakan `_madewith=0` untuk menghilangkan catatannya. Di baris perintah, gunakan `--no-madewith`. Untuk server MCP, gunakan `madeWith: false`.
:::

::: details Skill merek, halaman merek dan perusahaan mitra dalam catatan
**Skill merek.** Saat agen mencantumkan [skill merek](/info/brand-skills.html) yang diikutinya, catatan memuat setiap skill dengan revisinya, seperti *Guided by: acme-brand 1.0*. Lolly tidak menguji karya terhadap skill. Daftar itu hanya berasal dari argumen `brandSkills` di [server MCP](/info/mcp.html), jadi karya yang dibuat di aplikasi tidak memilikinya. Teks skill internal tidak pernah dicatat. PDF atau JPEG dari server MCP menyimpan daftar itu hanya di Content Credential-nya, jadi sertakan `c2pa` untuk file tersebut.

**Halaman merek.** Penerbit sistem desain dapat menambahkan alamat [halaman mereknya](/info/brand-page.html#lead-back-from-your-files) ke catatan. Pengaturan ini nonaktif secara default, dan sistem desain yang disalin atau diimpor datang dengan pengaturan nonaktif. Sistem desain yang dikelola mempertahankan alamat yang diatur pengelolanya.

**Perusahaan mitra.** Karya dari program mitra Lolly Work mencatat perusahaan, program dan revisi detail perusahaannya, seperti *Partner: Northwind IT (Resellers, EMEA)*, serta revisi kit mitranya. Yang tidak dicatat adalah orang, detail kontak, alamat dan mata uang. Lihat [Catatan mitra di dalam file](/info/manage/partner-programmes.html#the-partner-record-in-files).

Hapus centang kartu **Sistem desain** untuk menghilangkan semua ini.
:::

::: details Tempat setiap format menyimpan catatan sistem desain
- **Content Credential:** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` dan `brandPage` di assertion `tools.lolly.export`.
- **PNG, JPEG, WebP dan JXL:** nilai yang sama sebagai properti `lolly:` di paket XMP, dalam namespace `https://lolly.tools/ns/export/1.0/`.
- **SVG:** properti `lolly:` yang sama di blok `<metadata>`.
- **PDF:** kata kunci, seperti *Design system: Acme* dan *Colourway: Beach*.

HTML, Markdown dan CSS hanya menyimpan catatan di Content Credential-nya. CSV, JSON, file kalender, EPS, EMF, DXF dan BMP tidak dapat menyimpan catatan, jadi kartunya tidak muncul. PNG yang digambar baris perintah tanpa browser hanya menyimpan catatan di kredensialnya.
:::

::: details Content Credentials (C2PA)
Content Credential adalah catatan [C2PA](https://c2pa.org) yang ditandatangani tentang apa yang membuat file dan kapan. Perubahan setelahnya terlihat sebagai catatan yang rusak. Kartu **C2PA** dicentang untuk hampir semua alat. Hapus centangnya, atau gunakan `c2pa=off` di tautan, untuk menghilangkan kredensialnya. SVG lalu juga kehilangan kredensial karya apa pun di dalamnya. Lolly menandatangani di perangkat Anda, dan kuncinya tidak pernah keluar dari perangkat.

**Format.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus dan FLAC, juga setiap format ini di dalam ZIP. ICO, EPS, EMF, DXF, BMP, PowerPoint, format Office serta format teks dan data lainnya tidak dapat memilikinya. Hanya Lolly Verify yang dapat membaca kredensial di file WebM, OGG dan Opus. Pembaca lain memerlukan SVGZ yang sudah didekompresi.

**Yang dicatat kredensial**

- Alat, aplikasi dan waktunya, serta renderer yang menggambar halaman Lolly Design.
- [Sistem desain dan colourway](#the-design-system-record).
- Pengaturan Anda. Pilihan menu, angka, sakelar dan warna dicatat apa adanya. Judul, nama, catatan, tautan dan tanggal yang Anda ketik hanya dicatat sebagai sidik jari digital, sehingga tidak ada yang dapat membaca kata-katanya di file.
- Nama dan email Anda sebagai pembuat, hanya jika **Gunakan detail saya untuk membuat** aktif di **Pengaturan → Preferensi → Detail Anda**.
- Gambar di halaman yang memiliki kredensialnya sendiri, dan sumber AI apa pun yang tercatat di dalamnya. Untuk Darkroom, Filter dan Lolly Asset Export, gambarnya dicatat sebagai karya asli.
- [Karya yang dikreditkan](#source-credits), seperti emoji, dan [lagu tersimpan](/info/generated-music.html#what-a-track-records) dalam ekspor video atau audio. Pembuat lagu dicatat hanya jika **Gunakan detail saya untuk membuat** aktif.
- Untuk klip yang dipotong dari [rekaman](/info/batch.html#start-from-a-recording): nama file dan sidik jari digital rekaman, serta awal dan akhir potongannya. Kata-kata, pembicara dan foldernya tidak disertakan.
- [Persetujuan](/info/work-approvals.html#review-an-exported-file) dari Lolly Work, jika ada yang tercatat: id, tanggal dan sidik jari digital file yang ditinjau. Tidak ada nama, email atau komentar di dalamnya.
- Untuk file yang dibuat dari sebuah [intent](/info/visual-intent.html#what-goes-in-the-file): tujuan, alat dan bahasanya. Prompt dicatat sebagai sidik jari digital, kecuali orang atau agen yang menjalankan render meminta agar kata-katanya dicatat.

**Yang dilihat orang lain.** Aplikasi Adobe, `c2patool` dan contentcredentials.org/verify dapat membaca kredensialnya. Penandatangannya ditampilkan sebagai *unverified*, karena kuncinya dibuat di perangkat Anda. Untuk menandatangani dengan [identitas terverifikasi](/info/content-credentials-identity.html), daftarkan diri di **Pengaturan → Preferensi → Content Credentials**.

Untuk memeriksa file, lepas filenya ke [Lolly Verify](/#/verify) atau jalankan `lolly validate <file>`. PDF dengan kata sandi tidak dapat memiliki kredensial. Utilitas yang mengubah file Anda sendiri tidak menambahkan kredensial.
:::

::: details Kredit sumber
Jika sebuah desain memakai karya orang lain, seperti set emoji, kredensial mencatat karya itu, pembuatnya, lisensinya dan apa yang diubah. Baris **Kredit sumber** di **Klaim konten** menunjukkan apa yang diminta setiap sumber sebelum Anda mengunduh. Setelah diunduh, Lolly membaca filenya untuk memastikan kreditnya ada. Jika lisensi memberi Anda pilihan, sebuah kartu menampilkan opsinya. Lolly tidak pernah menghentikan unduhan. Di alat yang digambar sebagai satu SVG, emoji berasal dari perangkat Anda dan tidak memiliki kredit. [Hak dan kredit karya](/info/creative-rights.html) mencantumkan lisensinya.
:::

<!--i:eti-lock-->
## Perlindungan kata sandi

Untuk PDF atau ZIP, buka **Kata sandi** di **Klaim konten** dan ketik kata sandi. Untuk file rahasia, pilih **Strong: Encrypted AES-256**. **Weak: Simple Password** hanya mencegah file dibuka sembarangan.

::: details Yang dicakup setiap kunci
- **PDF Weak:** RC4 40-bit, untuk PDF RGB tanpa tanda cetak atau bleed. Kata sandinya harus berupa ASCII biasa, dan hanya 32 karakter pertama yang dihitung.
- **PDF Strong:** AES-256 (PDF 2.0), untuk PDF apa pun, termasuk Print PDF dan PDF di dalam ZIP batch. Print PDF mempertahankan CMYK, tanda cetak dan output intent-nya, tetapi tidak dapat dinyatakan sebagai PDF/X-4.
- **ZIP:** ekspor ZIP, folder dari Proyek atau batch. Kata sandinya mengunci setiap file di dalamnya, dengan ZipCrypto (Weak) atau AES-256 (Strong). PDF di dalamnya juga dikunci dengan AES-256.

Kata sandi kosong berarti tidak ada kunci. Lolly tidak pernah menulis kata sandi yang diketik ke dalam tautan. Tautan dengan `?password=` berfungsi satu kali, dan Lolly menghapus kata sandinya dari alamat ([selengkapnya tentang password](/info/url-parameters.html#more-on-password)).

Untuk memberi kata sandi pada tautan berbagi, lihat [Bagikan tautan](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Salin, bagikan atau kirim

- <!--i:photos--> **Salin** menaruh file di papan klip. Jika browser tidak dapat menyalin gambar, Lolly mengunduh filenya.
- <!--i:folder--> **Keep editable** menyimpan desain ke Proyek, sehingga Anda bisa mengubahnya nanti.
- <!--i:link--> **Bagikan** membuat [tautan atau file .lolly](/info/using.html#sharing-your-work).
- <!--i:upload--> **Kirim ke** menaruh file di layanan yang Anda hubungkan, seperti Google Drive.
- <!--i:layers--> **More ways to save and reuse** memuat **Save to Projects folder…**, **Save output to Assets** dan **Make many versions**.

::: details Tautan berbagi dari Google Drive, Nextcloud, S3, Dropbox dan OneDrive
Setelah Anda mengirim file, **Buat tautan berbagi** membuat tautan di layanan itu tanpa mengunggah lagi. **Bagikan lewat cloud Anda**, di dialog Bagikan, mengirim file `.lolly` sekaligus membuat tautannya. Panelnya menunjukkan siapa yang bisa membuka tautan dan kapan tautan kedaluwarsa.

Untuk berhenti berbagi, buka **Tautan yang telah Anda bagikan** di dialog Bagikan. Tautan Nextcloud bisa memiliki kata sandi dan tanggal kedaluwarsa. Tautan S3 berlaku 1 hingga 7 hari, dan Anda tidak dapat menghentikannya lebih awal. Lolly tidak menyimpan salinan file atau data masuk Anda di server. [Privasi](/info/privacy.html#every-network-request-the-app-can-make) mencantumkan apa yang diterima setiap layanan.
:::

::: details Persetujuan dan pengiriman dengan Lolly Work (opsional)
[Organisasi yang memakai Lolly Work](/info/organisation.html) dapat memilih format dan pengaturan yang dilihat anggotanya. Jika sebuah file memerlukan persetujuan, **Minta persetujuan** menggantikan **Unduh**.

Lolly Work juga dapat mengirim file ke tujuan S3, WebDAV dan HTTP, dengan langkah persetujuan, tanda terima dan catatan audit. Pengiriman itu menuju layanan milik organisasi. Unduhan biasa tetap berada di perangkat Anda. Operator dapat membaca [panduan pengiriman](/info/work-delivery.html) dan [Batch dan otomatisasi CLI](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details Id format untuk tautan dan CLI
Di tautan, gunakan `format=png`. Di [baris perintah](/info/cli.html), gunakan `--export=png`. [Tautan yang melakukan sesuatu saat dibuka](/info/url-export.html#every-format-value) mencantumkan semua nilainya. Baris perintah juga menerima `svgz`, `wmf`, `bmp`, `aac`, `ogg` dan `flac`, dan format paket `rpm` dan `tar.gz` menaruh filenya di dalam paket Linux.
:::
