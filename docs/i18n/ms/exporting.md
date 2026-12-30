# Eksport fail

Tekan **Eksport**, pilih format dan tekan **Muat turun**. Lolly membuat fail itu pada peranti anda.

![Poster peta jalan Brisbane dalam skema warna Beach, dengan panel eksport terbuka di sebelah poster: nama fail, format, saiz dan rekod skema warna](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Eksport dalam empat langkah

::: steps
- <!--i:eti-upload--> **Tekan Eksport** Butang ini ialah separuh kiri pil **Eksport | Simpan**. Pada telefon, cari butang **Eksport**.
- <!--i:eti-file--> **[Pilih format](#pick-a-format)** Menunya di sebelah nama fail.
- <!--i:eti-crop--> **[Tetapkan saiz](#size-and-print-units)** Gunakan piksel untuk skrin dan milimeter untuk cetakan.
- <!--i:eti-download--> **Tekan Muat turun** Kemudian [cari fail itu](/info/find-your-work.html#find-a-file-you-downloaded) dalam folder muat turun anda.
:::

Buka salah satu daripada ini dan eksport satu salinan.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Pilih format

| Untuk | Pilih |
|---|---|
| Skrin, mesej atau slaid | **PNG** |
| Halaman, atau apa-apa yang anda cetak | **PDF** |
| Logo yang mesti kekal tajam pada sebarang saiz | **SVG** |

::: figure exporting-format-chooser
Format bagi setiap jenis kegunaan.
:::

::: details Setiap format dan kegunaannya
- **PNG**, **JPG**: gambar untuk mana-mana aplikasi. Fail JPG lebih kecil, dan PNG tidak kehilangan kualiti
- **WebP**, **AVIF**: gambar yang lebih kecil untuk laman web
- **SVG**: logo atau lukisan pada sebarang saiz. Kesan yang tidak dapat dilukis oleh SVG dimasukkan sebagai gambar
- **EMF**: lukisan untuk PowerPoint, Word atau Google Drawings, dengan teks yang boleh anda sunting
- **EPS**, **EPS (CMYK)**: lukisan untuk Illustrator atau kedai cetak
- **DXF**: garisan potong untuk pemotong laser, plotter vinil atau mesin CNC
- **PDF**: halaman yang dicetak pada saiz sebenarnya
- **Print PDF**, **Print TIFF**: fail CMYK untuk mesin cetak
- **PowerPoint**, **Word**, **OpenDocument**: slaid dan dokumen yang boleh disunting orang
- **Penpot**, **InDesign IDML (static subset)**: susun atur untuk dibuka dalam Penpot atau InDesign
- **MP4**, **WebM**: video
- **GIF**, **APNG**, **WebP Animasi**: gambar bergerak tanpa bunyi
- **Animated SVG**: lukisan bergerak yang berulang pada sebarang saiz (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: garis masa Lolly Design untuk alat Lottie atau Premiere
- **MP3**, **WAV**, **M4A**, **Opus**: bunyi tanpa gambar
- **SRT**, **VTT**: kapsyen untuk pemain video
- **TTML**, **SCC**: [kapsyen untuk siaran](#broadcast-captions)
- **HTML**: e-mel, tandatangan e-mel, halaman web atau animasi yang dimainkan dalam pelayar
- **MD**, **TXT**: teks biasa
- **ICS**, **VCF**: acara kalendar atau kad kenalan
- **CSV**, **JSON**: data untuk digunakan semula
- **SCORM (LMS)**: [kursus latihan](#scorm-course-packages)
- **ICO**: favicon atau ikon aplikasi dalam beberapa saiz
- **ZIP**: beberapa fail bersama, seperti [e-mel dengan gambarnya](/info/create/email.html)

[Setiap format yang boleh dibuka dan dibuat oleh Lolly](/info/formats.html) mempunyai kad bagi setiap satunya.
:::

::: details Teks dalam bahasa lain
Apabila sesuatu fon dalam sistem reka bentuk anda mempunyai huruf itu, SVG dan PDF melukisnya sebagai garis luar. Apabila tiada fon yang mempunyainya, Lolly menggunakan [fon sandaran](/info/fallback-fonts.html), dan panel eksport menunjukkan yang mana satu.

Teks yang tidak disokong oleh mana-mana fon menjadi gambar dalam PDF, EPS atau WMF, dan orang tidak boleh memilih atau mencari perkataan itu. Dalam SVG, perkataan itu kekal sebagai teks langsung. Panel eksport menyenaraikan skripnya. Tambah fon dengan huruf itu untuk mengekalkan perkataan sebagai teks vektor.
:::

::: details Alat di dalam reka bentuk
Kotak imej dalam Lolly Design boleh menunjukkan alat lain, seperti carta. Carta itu kekal sebagai vektor dalam SVG dan PDF, dan menjadi piksel dalam PNG, JPG dan WebP. Fail HTML, Markdown dan TXT tidak menyertakan alat yang dibenamkan.
:::

### Ketelusan

Tandakan **Transparent background** dalam panel eksport. PNG, WebP, AVIF, SVG, APNG dan WebP animasi mengekalkan latar lutsinar, dan GIF mengekalkan tepi yang tegas. JPG dan PDF sentiasa mempunyai latar belakang.

<!--i:eti-crop-->
## Saiz dan unit cetakan

Tetapkan lebar, tinggi dan unit. Dalam `mm`, `cm`, `in`, `pt` atau `pc`, anda juga menetapkan **DPI**, yang bermula pada 300. Ini halaman A4:

![Baris dimensi ditetapkan kepada 210 kali 297 mm, dengan medan DPI ditunjukkan kerana unitnya fizikal](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Untuk gambar yang lebih terperinci, gunakan lebar dan tinggi yang lebih besar atau DPI yang lebih tinggi.

::: details Apa yang dilakukan oleh setiap format dengan saiz cetakan
- **PDF:** halaman pada saiz itu dengan tepat.
- **PNG, JPG, WebP dan TIFF:** piksel untuk saiz itu pada DPI yang anda tetapkan, dengan resolusi direkodkan dalam fail.
- **SVG:** unit cetakan, dengan viewBox dalam piksel.

Alat tanpa medan saiz mengeksport pada saiz pikselnya sendiri.
:::

<!--i:eti-stamp-->
## Cetakan

Pencetak pejabat memerlukan **PDF**. Kedai cetak memerlukan **Print PDF**, iaitu fail CMYK. Tandakan **Marks & bleed** untuk menambah bleed, tanda potong dan bar warna, dan tetapkan bleed dalam milimeter.

::: details Profil cetakan, dakwat hitam dan tanda cetak
**Profil** menetapkan piawaian cetakan. Yang lalai ialah **Coated FOGRA39**, dan FOGRA51, SWOP dan GRACoL ada dalam menu yang sama. Warna sistem reka bentuk yang mempunyai nilai dakwatnya sendiri mengekalkan nilai itu. Warna lain ditukar melalui profil FOGRA39 Lolly, atau melalui profil anda sendiri apabila anda memilih baris **Embed** profil itu. FOGRA51, SWOP dan GRACoL menggunakan penukaran standard.

Warna kelabu dan hitam dicetak pada plat hitam sahaja, jadi tulisan kecil dicetak dengan bersih. Tulisan hitam dicetak tindih di atas warna di bawahnya, jadi anjakan kecil pada mesin cetak tidak meninggalkan tepi putih.

**Print TIFF** ialah piksel CMYK untuk kedai cetak yang meminta TIFF. Print TIFF dan **EPS (CMYK)** menggunakan profil cetakan yang sama.

**Butiran cop** mencetak tarikh, alat dan nama anda pada jidar. Nama dalam huruf yang tiada dalam fon jidar, seperti Arab atau Cina, dilukis sebagai gambar.
:::

::: details PDF berbilang halaman dan edaran nota
Booklet dan alat yang serupa membuat PDF dengan kulit depan, seberapa banyak halaman yang diperlukan oleh kandungan dan halaman belakang, dalam A4, US Letter atau A5. Fail ini dalam RGB dan tidak mempunyai tanda potong atau bleed. Dalam Lolly Design, tandakan **Edaran nota** untuk mendapatkan halaman menegak bagi setiap slaid dengan nota pembentangnya.
:::

::: details Dakwat khas sebagai warna proses
Sistem reka bentuk boleh memberi sesuatu warna dakwat khas, seperti warna Pantone atau HLC. **Print PDF** mencetak warna itu pada platnya sendiri. Dalam Lolly Demo, setiap warna mempunyai dakwat khas kecuali Sugar, Daylight dan Void.

Untuk fail empat warna, tandakan **Cetak spot ink sebagai process** dalam kad **Profil**. Setiap dakwat khas kemudian dicetak dengan sian, magenta, kuning dan hitam, menggunakan nilai CMYK daripada sistem reka bentuk. Warna tanpa nilai CMYK ditukar melalui profil cetakan. Kotak ini dimatikan secara lalai. Kotak ini muncul untuk **Print PDF** sahaja, dan hanya apabila sistem reka bentuk mempunyai dakwat khas.

Kemasan seperti kerajang, timbul, varnis khas atau potongan acuan mengekalkan platnya sendiri walaupun kotak itu ditandakan.

**Print TIFF** dan **EPS (CMYK)** tidak mempunyai plat khas, jadi setiap dakwat dicetak dengan empat warna CMYK. Kemasan dicetak dalam fail itu sebagai bentuk hitam, dan kad **Sebelum anda eksport** melaporkan ralat.

Dalam pautan, gunakan `_spots=process`. Pada baris perintah, gunakan `--spots=process`. [Lagi tentang _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details Kemasan daripada karya seni
Kad **Kemasan** menambah plat untuk kerajang, UV khas, timbul, benam atau sentuhan lembut pada **Print PDF**. Pilih kemasan, kemudian pilih seluruh karya, kawasan terangnya, kawasan gelapnya atau satu warna. **Threshold** menetapkan kecerahan tempat plat bermula, daripada 0 (hitam) hingga 100 (putih). Untuk satu warna, nilai yang lebih tinggi merangkumi lebih banyak warna yang serupa.

Karya dicetak tanpa perubahan dan plat itu dicetak tindih. Pencetak yang tidak boleh menggunakan plat itu melihat hitam pekat di tempatnya. Plat itu meluas hingga ke bleed, dan tidak merangkumi bahagian karya yang lutsinar. Apabila tiada bahagian karya yang sepadan, fail tidak mempunyai plat kemasan.

Kad ini bermula pada **Tiada**. Sistem reka bentuk juga boleh menandakan warna sebagai kemasan, dan satu fail boleh mempunyai kedua-duanya. Alat Finish Preview menunjukkan kemasan pada gambar sebelum anda menempah cetakan.

Dalam pautan, gunakan `_finish=foil:dark:50`. [Output sedia cetak](/info/url-export.html#print-ready-output) menerangkan setiap pilihan.
:::

::: details Semakan sebelum dan selepas anda mengeksport
**Sebelum anda eksport** ialah kad di bahagian bawah panel. Kad ini menunjukkan saiz dan bleed, liputan dakwat, bilangan plat dan bilangan halaman. Kad ini tidak pernah menyekat eksport. Lolly Design sentiasa menunjukkan kad ini, dengan [semakannya sendiri](/info/design.html#before-you-export). Untuk semakan cetakan, hidupkan **Preflight cetakan** dalam **Tetapan → Pilihan tambahan**. Preflight cetakan dimatikan secara lalai, dan deployment Lolly Work boleh menghidupkannya untuk ahlinya.

**Selepas anda mengeksport**, Lolly membaca fail siap dan membandingkannya dengan pilihan anda: format, saiz, tempoh, latar lutsinar, CMYK, HDR, Content Credentials dan kata laluan. Panel menyenaraikan setiap perbezaan. Baris perintah menulis senarai penuh dengan [`--export-report`](/info/cli-rendering.html).

`lolly preflight` [mengira plat dan menyemak kerja cetakan](/info/cli-automation.html#preflight-an-export-lolly-preflight) dalam terminal.
:::

::: details Semakan kebolehcapaian PDF daripada baris perintah
Untuk PDF, `--export-report` juga menyenaraikan 32 semakan kebolehcapaian. Keputusannya sama ada lulus, gagal, tidak berkenaan atau perlu disemak oleh orang. Enam semakan sentiasa perlu disemak oleh orang: susunan bacaan, kontras warna, kelipan, skrip, had masa dan pautan berulang.

Senarai ini tidak membuktikan bahawa PDF memenuhi PDF/UA atau boleh digunakan dengan teknologi bantuan. Uji fail itu dengan pembaca skrin. Fail yang memerlukan kata laluan disenaraikan sebagai belum disemak. Untuk menyemak PDF yang anda terima, lepaskan fail itu pada [Lolly Verify](/#/verify).
:::

::: details Kos daripada kad kadar
Kad kos boleh mengira harga kerja cetakan daripada **kad kadar**, iaitu senarai harga JSON daripada pencetak anda. Aplikasi tidak mempunyai butang untuk memuatkannya. Kad kadar datang daripada katalog sesuatu deployment, atau daripada sambungan pilihan yang dihidupkan oleh orang yang mengehos Lolly sendiri. Tanpa kad kadar, tiada harga ditunjukkan. Pada baris perintah, gunakan `--rate-card=<file.json>`.

Setiap baris ialah kadar pencetak anda didarab dengan kiraan daripada Lolly, seperti `4 plate × €35.00`. Jumlahnya menunjukkan siapa yang mengeluarkan kadar itu dan tarikhnya.

- Apabila satu baris tidak mempunyai harga, **tiada jumlah** ditunjukkan.
- Apabila kiraan ialah nilai maksimum, subjumlah ditunjukkan sebagai **up to**.
- Selepas kadar tamat tempoh, anda hanya melihat kiraan sehingga anda menekan **Guna kadar ini juga**.
- Apabila anda membuka **pautan**, harga disembunyikan sehingga anda memintanya pada peranti itu.

Kad ini bukan sebahagian daripada fail, dan hanya pencetak anda boleh memberikan sebut harga.
:::

<!--i:eti-pen-->
## Fail yang kekal boleh disunting di tempat lain

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda dan alat lain mengeksport PowerPoint, dengan satu slaid bagi setiap halaman. Rakan sekerja boleh menyunting teks dan bentuk serta mengambil gambarnya.

![Panel eksport dengan PowerPoint dipilih: satu slaid setiap halaman, teks dan bentuk dikekalkan boleh sunting](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details Apa yang kekal boleh disunting dalam PowerPoint
- **Teks** menjadi kotak teks dengan fon, saiz, warna, ketebalan dan penjajaran yang sama.
- **Logo dan ikon** ialah gambar SVG. Dalam PowerPoint, pilih **Convert to Shape** untuk menyuntingnya.
- **Gambar** kekal berasingan pada resolusi penuh. Gambar yang dipangkas mengekalkan bahagian yang tersembunyi. Penapis atau adunan menjadi sebahagian daripada gambar.
- **Latar belakang, sempadan dan garisan** menjadi bentuk. Bulatan, elips dan bentuk pil daripada Lolly Design kekal sebagai bentuk.

Susun aturnya adalah anggaran. Penapis atau topeng yang rumit menjadi gambar. Semua slaid mengikut saiz halaman pertama.

Untuk membawa pembentangan ke dalam Lolly, lihat [Jenamakan semula pembentangan](/info/rebrand.html) atau [Import reka bentuk](/info/design-import.html).
:::

::: details Penpot
Kebanyakan alat yang mengeksport SVG juga mengeksport fail **Penpot** (`.penpot`). Dalam Penpot, pilih projek dan **Import**. Jika anda menyambungkan Penpot kepada Lolly, **Hantar ke Penpot** mengimport fail itu untuk anda.

- Teks, bentuk, laluan, kecerunan dan imej kekal boleh disunting.
- Warna atau fon daripada sistem reka bentuk anda ialah token yang dipautkan. Ubah token itu dan setiap bentuk yang menggunakannya turut berubah.
- Keseluruhan reka bentuk ialah komponen dalam panel Assets.
- Ilustrasi yang rumit atau kanvas langsung menjadi gambar.

Setiap bingkai daripada Lolly Design menjadi papan. Warna, tipografi dan token sistem reka bentuk turut dimasukkan. Untuk membawa kembali token yang telah diubah, import fail itu dalam [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument dan InDesign
**Lolly Doc Studio** mengeksport **Word** (DOCX) dan **OpenDocument** (ODT) dengan perenggan dan tajuk yang boleh anda sunting. Fail Word menggunakan fon dan warna teks sistem reka bentuk serta saiz halaman yang anda pilih.

**Lolly Design** mengeksport **InDesign IDML (static subset)**: teks, segi empat tepat, bujur dan imej PNG atau JPEG, dengan satu hamparan bagi setiap artboard. Dalam InDesign, semak pautan imej, fon dan pembalutan teks. Kesan, animasi, teks yang mengalir melalui beberapa bingkai dan bentuk yang tidak disokong menghentikan eksport, dan satu laporan menyenaraikannya. Untuk karya siap, hantar PDF.
:::

::: details Garis masa: dotLottie dan Premiere
Daripada garis masa Lolly Design, **dotLottie** membuat animasi yang boleh anda sunting dalam alat Lottie. [Animasi Lottie](/info/sequence-editor.html#lottie-animations) menyenaraikan apa yang dikekalkan dalam fail. **Premiere XML + media** membungkus klip dan media asalnya untuk Premiere. Lihat [Pertukaran XML Premiere](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (pakej kursus)
Hidupkan **Latihan dan kursus** dalam **Tetapan → Pilihan tambahan**. Kemudian pilih **Eksport kursus** dalam alat, atau untuk folder atau pilihan dalam Projek. Dalam Lolly Design, pilih **SCORM (LMS)** dan tekan **Muat turun**.

1. Semak kandungan dan susunannya.
2. Pilih halaman pegun, video, audio atau muat turun bagi setiap sumber, dan tambah teks pelajaran serta huraian.
3. Pratonton kursus itu.
4. Pilih laman web, SCORM 1.2, SCORM 2004 4th Edition atau sasaran xAPI eksperimen, dan muat turun ZIP.

Pelajar mesti mengesahkan setiap pelajaran wajib dan memilih Finish. Pakej itu tidak memerlukan akaun Lolly. Letakkan ZIP laman web pada hos web, atau import ZIP LMS tanpa perubahan, dan uji di sana sebelum anda berkongsi kursus. [Bina kursus](/info/training-creators.html) mempunyai panduan penuh.
:::

### DXF (fail pemotongan)

Pemotong laser, plotter vinil dan mesin CNC membaca DXF. Reka bentuk Street Map terdiri daripada strok sahaja, jadi setiap jalan menjadi laluan potong.

::: showcase
![Render Street Map Paris dalam dakwat pada latar krim - seni garisan tulen, jadi setiap lejang dikekalkan apabila dihantar ke pemotong](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Paris sebagai tujuh laluan potong.
:::

::: details Apa yang tidak disertakan dalam fail DXF
Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map dan Wordmark mengeksport DXF dalam format AutoCAD R12, dengan garis luar dalam milimeter. Teks menjadi garis luar. Setiap warna menjadi warna AutoCAD Color Index yang terdekat, yang selalunya menetapkan operasi pemotong.

Foto atau kawasan berpenapis tidak mempunyai laluan potong, jadi eksport meninggalkan kawasan itu dan memberi amaran kepada anda. Gunakan SVG atau PDF untuk mengekalkan gambar. Teks yang tidak disokong oleh mana-mana fon, termasuk [fon sandaran](/info/fallback-fonts.html), menghentikan eksport dengan mesej yang memetik teks itu.
:::

<!--i:eti-film-->
## Gerakan dan bunyi

### Video

Pilih **MP4** atau **WebM**, kemudian tetapkan **Tempoh**. **Mula selepas** menunggu seketika sebelum merakam, supaya fon dan animasi sedia dahulu.

![Tetapan masa untuk eksport beranimasi: Start after, Duration, Motion blur dengan Shutter anglenya dan Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

Untuk pembentangan, buka menu Bentang dalam Lolly Design dan pilih **Eksport slaid sebagai video**.

::: details Kualiti, kodek, kapsyen dan muzik
- **Kualiti** mempunyai Fail lebih kecil, Seimbang dan Kualiti terbaik. **Lanjutan** mempunyai **Kodek**, **Kadar kerangka**, **Mod rate** dan **Pengekod**.
- **Kabur gerakan** (Mati, Kualiti draf, Standard atau Tinggi) mengaburkan gerakan pantas dan menjadikan eksport lebih perlahan. **Sudut pengatup** menetapkan kadarnya.
- **Rakam secara langsung** merakam pratonton pada skrin anda dalam masa nyata, jika pelayar menyokongnya.
- **Sari kata** menambah **Trek terbenam**, atau **Sidecar .vtt + .srt** di sebelah video.
- **Audio track** menambah muzik yang berulang atau berhenti bersama klip, dengan pudar dan aras bunyi. **Duck to** merendahkan muzik semasa klip mempunyai bunyi.
- **Slaid** masing-masing dimainkan mengikut masanya sendiri, atau mengikut **Tempoh** apabila masanya tidak ditetapkan. Peralihan slaid dimainkan sebagai pudar silang.

Apabila pelayar tidak dapat membuat MP4 atau WebM, pautan yang meminta salah satunya memberi anda yang satu lagi. Apabila rakaman panjang kehilangan bingkai atau tempoh, panel eksport menunjukkan perubahan itu. Dalam pautan, gunakan `vq`, `codec`, `fps`, `seconds` dan `wait` ([Parameter URL](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details Animasi yang dimainkan dalam pelayar
**HTML** daripada dokumen Lolly Design yang bermasa, atau daripada Snippet, ialah satu fail dengan kawalan main, cari kedudukan dan bunyi. Fon, imej dan bunyi ada di dalamnya, dan fail itu dimainkan di luar talian. Filem dengan adegan juga mempunyai menu. Jujukan dengan klip video, Lottie atau 3D belum boleh dieksport sebagai HTML, jadi eksport video.
:::

::: details Gambar pegun daripada gubahan bermasa
Gambar pegun daripada garis masa [Sequence](/info/sequence-editor.html) ialah bingkai pada penunjuk main. Gerakkan penunjuk main ke saat yang anda mahu, kemudian eksport.

Untuk beberapa gambar pegun, tetapkan **Bingkai** di sebelah saiz, sehingga 64. Lolly membahagikan jujukan kepada bahagian yang sama panjang dan mengambil bahagian tengah setiap satunya.

::: figure exporting-contact-sheet
Empat bingkai daripada satu jujukan.
:::

PNG, JPG, WebP dan SVG datang dalam ZIP: `<name>-01.png`, `-02.png` dan seterusnya. PDF mempunyai satu halaman bagi setiap gambar pegun. Dalam pautan, gunakan [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Kapsyen siaran
Captions juga mengeksport **TTML** dan **SCC**, dengan perkataan dan masa yang sama seperti fail SRT dan VTT.

- **TTML** ialah IMSC1.1 Text Profile dengan satu kawasan di tengah bawah. Formatnya tidak mempunyai warna, fon atau kedudukan bagi setiap kapsyen.
- **SCC** mempunyai kapsyen pop-on CEA-608 pada saluran 1, pada 29.97 bingkai sesaat dengan kod masa drop-frame. Setiap kapsyen dibalut pada 32 lajur dan mempunyai paling banyak 15 baris. Aksara di luar set CEA-608 menghentikan eksport, dan mesej menunjukkan aksara itu. Kapsyen yang tidak sempat dimuatkan bermula beberapa bingkai lewat.

Lolly tidak menulis kapsyen roll-up atau paint-on. SCC belum disemak dalam alat siaran atau pada penyahkod perkakasan, jadi uji satu fail dalam sistem anda sendiri dahulu.
:::

### Imej beranimasi

Pilih **GIF** untuk sembang dan e-mel. Format ini dimainkan di mana-mana, tetapi mempunyai sedikit warna sahaja. **APNG** dan **WebP Animasi** mempunyai warna penuh dan latar lutsinar. Ketiga-tiganya tidak mempunyai bunyi.

### Audio

Lolly Audiogram merakam suara anda, atau mengambil klip yang anda tambah, dan menyimpannya sebagai **MP3**, **WAV**, **M4A** atau **Opus**. Jika anda memangkas WAV yang tidak dimampatkan tanpa mengubah aras bunyi atau menambah pudar, sampel asalnya kekal.

<!--i:eti-copy-->
## Banyak fail serentak

| Anda ada | Gunakan |
|---|---|
| Jadual dengan satu baris bagi setiap fail | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) membuat ZIP yang mengandungi fail siap |
| Kerja yang disimpan dalam Projek | **Render pilihan** atau **Render folder** |
| Satu perubahan untuk beberapa reka bentuk | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) membukanya bersebelahan |

::: details Alat dengan beberapa halaman
Booklet, Print Sheet, Lolly Doc Studio dan Lolly Markdown Slides mengeksport PNG, JPG, WebP dan SVG sebagai satu fail bagi setiap halaman, dalam ZIP. Print Sheet mengekalkan helaian penuh dan tanda potongnya pada DPI yang anda tetapkan. Battlecards, dalam folder `community` sumber terbuka, menukar setiap baris jadual menjadi satu halaman dalam satu PDF.
:::

<!--i:eti-palette-->
## Warna dan HDR

Fail skrin menggunakan sRGB dan fail cetakan menggunakan CMYK. Kad **HDR** menjadikan warna jenama dan teks putih anda lebih terang pada skrin HDR, dan kawasan gelap kekal gelap. Kad ini dimatikan secara lalai.

::: details HDR (warna terang)
Kad ini muncul untuk PNG, JPG, AVIF, TIFF, MP4 dan WebM. Kad ini mempunyai empat gelangsar: **Putih** (titik paling terang, 400 hingga 2000 nit), **Reach** (sejauh mana cahaya itu masuk ke dalam ton), **Dark lift** (`0` mengekalkan kawasan gelap) dan **Fokus** (kekayaan warna).

Anda melihat cahaya itu dalam Preview, Quick Look dan Safari pada peranti Apple, atau dalam Chrome pada monitor HDR. Pada skrin SDR, fail kelihatan biasa.

::: warning Banyak platform membuang HDR
Platform yang menyimpan salinan baharu muat naik anda boleh menjadikan gambar gelap atau pudar. Gunakan HDR di tempat yang skrin atau lamannya anda kawal.
:::

Dalam pautan, gunakan `hdr=1`, atau `hdr=1600-60-0-50` untuk Putih, Reach, Dark lift dan Fokus. Pada [baris perintah](/info/cli.html), `--hdr=1` berfungsi untuk PNG dan JPG. Untuk mengekalkan fail asal HDR semasa anda menyunting, lihat [Warna luas dan penyuntingan HDR](/info/hdr-editing.html). [Lagi tentang hdr](/info/url-parameters.html#more-on-hdr) menyenaraikan kandungan setiap fail.
:::

::: details Profil warna
- **PNG dan JPG:** sRGB, dengan profil terbenam.
- **TIFF:** sRGB tanpa mampatan.
- **Print PDF:** CMYK, dengan piawaian cetakan dalam output intent.
- **Print TIFF:** piksel CMYK, dengan piawaian cetakan dalam metadata dan tanpa profil terbenam.
- **SVG:** sRGB.
- **EMF dan EPS:** RGB peranti. **EPS (CMYK)** ialah CMYK peranti.
- **DXF:** AutoCAD Color Index.

Kedua-dua format TIFF memerlukan komputer, kerana pelayar telefon tidak dapat memaparkannya.

SVG, EPS dan DXF menukar teks menjadi garis luar. EMF mengekalkan teks yang boleh disunting oleh Office dan Google Slides, melainkan anda menandakan **Garis luar fon**. Dalam PDF vektor, teks garis luar masih boleh dicari dan disalin. Dalam pautan, gunakan [`_text`](/info/url-parameters.html#the-file) untuk memilih. [Warna dalam enjin](/info/colour-engine.html) menerangkan cara Lolly mengolah warna.
:::

::: details PDF/X-4 dan profil cetakan anda sendiri
Untuk Print PDF yang mematuhi PDF/X-4, muatkan profil CMYK anda sendiri dan pilih baris **Embed** profil itu dalam kad **Profil**. Profil FOGRA39 terbina dalam menukar warna tetapi tidak dibenamkan, kerana versinya lebih baharu daripada yang diterima oleh PDF/X-4. Karya RGB yang tidak dapat ditukar, **Butiran cop** atau kata laluan **Strong** juga menghalang tuntutan PDF/X-4. [Bila Print PDF menuntut PDF/X-4](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4) mempunyai butirannya.
:::

<!--i:eti-badge-check-->
## Apa yang direkodkan dalam fail

Lolly menambah rekod tentang cara fail dibuat. Buka **Tuntutan kandungan** dalam panel eksport untuk melihatnya dan nyahtanda rekod yang tidak anda mahu.

::: figure exporting-what-travels
Setiap rekod, tetapan lalainya dan parameter pautannya.
:::

::: details Pilih lesen untuk karya anda
**Lesen** bermula pada *Tiada (semua hak terpelihara)*. Anda boleh memilih CC0 1.0, Public Domain Mark 1.0 atau lesen Creative Commons 4.0 (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND atau BY-NC-ND). Nama dan pautan lesen dimasukkan ke dalam metadata fail dan Content Credentialnya. Lolly tidak menyemak atau menguatkuasakan syaratnya. Pilihan itu disimpan bersama dokumen. Dalam pautan, gunakan `licence=`. Alat Claim mempunyai medan lesennya sendiri.
:::

::: details Asal usul & tera air
**Metadata.** Jika format mempunyai medannya, fail mengandungi perisian, sumber, nama alat dan baris kredit anda. Tiada apa-apa dimuat naik.

**Cap DRAFT.** Alat eksperimen mencetak cap yang boleh dilihat. Nyahtanda **Include DRAFT stamp** untuk mengeksport tanpa cap itu.

**Lolly Imprint.** Tera air halimunan ini dihidupkan secara lalai dalam PNG, JPG, JPEG XL, WebP, AVIF, TIFF dan BMP, dan dalam gambar yang dilukis oleh Lolly ke dalam fail PDF atau PowerPoint. Tera air ini tidak pernah ditambah pada gambar anda sendiri. Tera air ini tahan pemampatan semula, jadi [Lolly Verify](/#/verify) masih boleh mengenali salinan. Imprint ialah petunjuk dan tidak membuktikan dari mana sesuatu gambar datang. Imprint tidak mengandungi data peribadi. Nyahtanda **Lolly Imprint**, atau gunakan `imprint=0`. Ketahanannya dalam AVIF yang dikodkan semula belum diukur. [Cara Imprint berfungsi](/info/what-verify-checks.html#the-lolly-imprint)

**Kelayakan tahan lama.** Tera air kedua ini menggunakan format TrustMark, yang boleh dibaca oleh alat lain. Tera air ini dimatikan secara lalai, kerana satu model perlu dimuat turun sekali dan setiap eksport menjadi lebih perlahan. Format yang disokong ialah PNG, JPG, WebP, AVIF dan TIFF dalam aplikasi web. Gunakan `durable=1` dalam pautan.
:::

::: details Rekod sistem reka bentuk
Fail merekodkan sistem reka bentuk, versi yang diterbitkan dan [skema warna](/info/colourways.html), seperti *Rekod: Acme · Skema warna: Beach*. Kad **Sistem reka bentuk** dalam **Tuntutan kandungan** menunjukkan perkataan yang tepat sebelum anda mengeksport, dan Lolly Design menyenaraikannya di bawah *Terbenam dalam eksport*. Nyahtanda kad itu untuk mengeksport tanpa rekod ini. Nama sistem reka bentuk mungkin nama pelanggan, jadi baca perkataannya dahulu.

Huraian fail juga mengandungi skema warna: *“Made with https://lolly.tools : Chart (Beach colourway)”*. Pilihan terang atau gelap tidak direkodkan.

[Lolly Verify](/#/verify) menunjukkan rekod itu sebagai **Sistem reka bentuk**. *Recreate with these settings* membuka semula alat dengan versi dan skema warna yang sama. Jika peranti ini tidak mempunyai sistem reka bentuk itu, alat dibuka dengan sistem reka bentuk anda yang aktif.

Eksport berikut tidak menyertakan rekod: Lolly Batch, folder yang dieksport daripada Projek dan koleksi 3D, serta dalam aplikasi terminal, kelompok CSV, eksport Projek dan paparan render semua. Eksport satu fail daripada alat untuk merekodkan sistem reka bentuk.

Dalam pautan, gunakan `_madewith=0` untuk mengeksport tanpa rekod. Pada baris perintah, gunakan `--no-madewith`. Untuk pelayan MCP, gunakan `madeWith: false`.
:::

::: details Kemahiran jenama, halaman jenama dan syarikat rakan kongsi dalam rekod
**Kemahiran jenama.** Apabila ejen menyenaraikan [kemahiran jenama](/info/brand-skills.html) yang diikutinya, rekod mengandungi setiap kemahiran dengan nombor semakannya, seperti *Dipandu oleh: acme-brand 1.0*. Lolly tidak menguji karya dengan kemahiran itu. Senarai ini hanya datang daripada argumen `brandSkills` pada [pelayan MCP](/info/mcp.html), jadi karya yang dibuat dalam aplikasi tidak mempunyainya. Teks kemahiran dalaman tidak pernah direkodkan. PDF atau JPEG daripada pelayan MCP menyimpan senarai ini dalam Content Credentialnya sahaja, jadi hantar `c2pa` untuk fail tersebut.

**Halaman jenama.** Penerbit sistem reka bentuk boleh menambah alamat [halaman jenamanya](/info/brand-page.html#lead-back-from-your-files) pada rekod. Tetapan ini dimatikan secara lalai, dan sistem reka bentuk yang disalin atau diimport tiba dengan tetapan ini dimatikan. Sistem reka bentuk yang diurus mengekalkan alamat yang ditetapkan oleh pengurusnya.

**Syarikat rakan kongsi.** Karya daripada program rakan kongsi Lolly Work merekodkan syarikat, program dan nombor semakan butiran syarikat itu, seperti *Rakan kongsi: Northwind IT (Resellers, EMEA)*, serta nombor semakan kit rakan kongsinya. Rekod ini tidak mengandungi nama orang, butiran hubungan, alamat atau mata wang. Lihat [Rekod rakan kongsi dalam fail](/info/manage/partner-programmes.html#the-partner-record-in-files).

Nyahtanda kad **Sistem reka bentuk** untuk mengeksport tanpa semua ini.
:::

::: details Tempat setiap format menyimpan rekod sistem reka bentuk
- **Content Credential:** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` dan `brandPage` dalam pernyataan `tools.lolly.export`.
- **PNG, JPEG, WebP dan JXL:** nilai yang sama sebagai sifat `lolly:` dalam paket XMP, dalam ruang nama `https://lolly.tools/ns/export/1.0/`.
- **SVG:** sifat `lolly:` yang sama dalam blok `<metadata>`.
- **PDF:** kata kunci, seperti *Design system: Acme* dan *Colourway: Beach*.

HTML, Markdown dan CSS menyimpan rekod dalam Content Credentialnya sahaja. CSV, JSON, fail kalendar, EPS, EMF, DXF dan BMP tidak boleh menyimpan rekod, jadi kad itu tidak muncul. PNG yang dilukis oleh baris perintah tanpa pelayar menyimpan rekod dalam kelayakannya sahaja.
:::

::: details Content Credentials (C2PA)
Content Credential ialah rekod [C2PA](https://c2pa.org) yang ditandatangani tentang apa yang membuat fail dan bila. Perubahan pada fail selepas itu ditunjukkan sebagai rekod yang rosak. Kad **C2PA** ditandakan untuk hampir setiap alat. Nyahtanda kad itu, atau gunakan `c2pa=off` dalam pautan, untuk mengeksport tanpa kelayakan. SVG kemudian turut kehilangan kelayakan mana-mana karya di dalamnya. Lolly menandatangani pada peranti anda, dan kuncinya tidak pernah meninggalkan peranti.

**Format.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus dan FLAC, dan setiap satunya di dalam ZIP. ICO, EPS, EMF, DXF, BMP, PowerPoint, format Office serta format teks dan data yang lain tidak boleh mempunyai kelayakan. Hanya Lolly Verify boleh membaca kelayakan dalam fail WebM, OGG dan Opus. Pembaca lain memerlukan SVGZ dinyahmampatkan dahulu.

**Apa yang direkodkan oleh kelayakan**

- Alat, aplikasi dan masa, serta perender yang melukis halaman Lolly Design.
- [Sistem reka bentuk dan skema warna](#the-design-system-record).
- Tetapan anda. Pilihan menu, nombor, suis dan warna direkodkan seperti sedia ada. Tajuk, nama, nota, pautan dan tarikh yang anda taip direkodkan sebagai cap jari sahaja, jadi tiada sesiapa boleh membaca perkataannya dalam fail.
- Nama dan e-mel anda sebagai pengarang, hanya apabila **Guna butiran saya untuk mencipta** dihidupkan dalam **Tetapan → Pilihan → Butiran anda**.
- Gambar pada halaman yang mempunyai kelayakan sendiri, dan sebarang sumber AI yang direkodkan di dalamnya. Untuk Darkroom, Filter dan Lolly Asset Export, gambar itu direkodkan sebagai yang asal.
- [Karya yang dikreditkan](#source-credits), seperti emoji, dan [lagu yang disimpan](/info/generated-music.html#what-a-track-records) dalam eksport video atau audio. Pembuat lagu direkodkan hanya apabila **Guna butiran saya untuk mencipta** dihidupkan.
- Untuk klip yang dipotong daripada [rakaman](/info/batch.html#start-from-a-recording): nama fail dan cap jari rakaman, serta mula dan tamat potongan. Kata-kata, penutur dan folder tidak disertakan.
- [Kelulusan](/info/work-approvals.html#review-an-exported-file) daripada Lolly Work, jika ada yang direkodkan: id, tarikh dan cap jari fail yang disemak. Kelulusan itu tidak mengandungi nama, e-mel atau komen.
- Untuk fail yang dibuat daripada [tujuan karya](/info/visual-intent.html#what-goes-in-the-file): tujuan itu, alat dan bahasa. Prompt direkodkan sebagai cap jari, melainkan orang atau ejen yang menjalankan render meminta supaya perkataannya direkodkan.

**Apa yang dilihat oleh orang lain.** Aplikasi Adobe, `c2patool` dan contentcredentials.org/verify boleh membaca kelayakan itu. Semuanya menunjukkan penandatangan sebagai *unverified*, kerana kuncinya dibuat pada peranti anda. Untuk menandatangani dengan [identiti yang disahkan](/info/content-credentials-identity.html), daftar dalam **Tetapan → Pilihan → Content Credentials**.

Untuk menyemak fail, lepaskan fail itu pada [Lolly Verify](/#/verify) atau jalankan `lolly validate <file>`. PDF dengan kata laluan tidak boleh mempunyai kelayakan. Utiliti yang mengubah fail anda sendiri tidak menambah kelayakan.
:::

::: details Kredit sumber
Apabila reka bentuk menggunakan karya orang lain, seperti set emoji, kelayakan merekodkan karya itu, penciptanya, lesennya dan apa yang berubah. Baris **Kredit sumber** dalam **Tuntutan kandungan** menunjukkan apa yang diminta oleh setiap sumber sebelum anda memuat turun. Selepas muat turun, Lolly membaca fail itu untuk mengesahkan kreditnya. Apabila lesen memberi anda pilihan, satu kad menunjukkan pilihannya. Lolly tidak pernah menyekat muat turun. Dalam alat yang dilukis sebagai satu SVG, emoji datang daripada peranti anda dan tidak mempunyai kredit. [Hak kreatif dan kredit](/info/creative-rights.html) menyenaraikan lesennya.
:::

<!--i:eti-lock-->
## Perlindungan kata laluan

Untuk PDF atau ZIP, buka **Kata laluan** dalam **Tuntutan kandungan** dan taip kata laluan. Untuk fail sulit, pilih **Strong: Encrypted AES-256**. **Weak: Simple Password** hanya menghalang orang yang sekadar ingin tahu.

::: details Apa yang dilindungi oleh setiap kunci
- **PDF Weak:** RC4 40-bit, untuk PDF RGB tanpa tanda cetak atau bleed. Kata laluan mestilah ASCII biasa, dan hanya 32 aksara pertama dikira.
- **PDF Strong:** AES-256 (PDF 2.0), untuk mana-mana PDF, termasuk Print PDF dan PDF dalam ZIP kelompok. Print PDF mengekalkan CMYK, tanda cetak dan output intent, tetapi tidak boleh menuntut PDF/X-4.
- **ZIP:** eksport ZIP, folder daripada Projek atau kelompok. Kata laluan mengunci setiap fail di dalamnya, dengan ZipCrypto (Weak) atau AES-256 (Strong). PDF di dalamnya juga dikunci dengan AES-256.

Kata laluan kosong bermaksud tiada kunci. Lolly tidak pernah menulis kata laluan yang ditaip ke dalam pautan. Pautan dengan `?password=` berfungsi sekali, dan Lolly membuang kata laluan itu daripada alamat ([lagi tentang password](/info/url-parameters.html#more-on-password)).

Untuk meletakkan kata laluan pada pautan kongsi, lihat [Kongsi pautan](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Salin, kongsi atau hantar

- <!--i:photos--> **Salin** meletakkan fail pada papan keratan anda. Jika pelayar tidak dapat menyalin imej, Lolly memuat turun fail itu.
- <!--i:folder--> **Keep editable** menyimpan reka bentuk ke Projek, supaya anda boleh mengubahnya kemudian.
- <!--i:link--> **Kongsi** membuat [pautan atau fail .lolly](/info/using.html#sharing-your-work).
- <!--i:upload--> **Hantar kepada** meletakkan fail dalam perkhidmatan yang anda sambungkan, seperti Google Drive.
- <!--i:layers--> **More ways to save and reuse** mengandungi **Save to Projects folder…**, **Save output to Assets** dan **Make many versions**.

::: details Pautan kongsi daripada Google Drive, Nextcloud, S3, Dropbox dan OneDrive
Selepas anda menghantar fail, **Buat pautan kongsi** membuat pautan dalam perkhidmatan itu tanpa muat naik kedua. **Kongsi melalui awan anda**, dalam dialog Kongsi, menghantar fail `.lolly` dan membuat pautannya sekali gus. Panel menunjukkan siapa yang boleh membuka pautan itu dan bila pautan itu luput.

Untuk berhenti berkongsi, buka **Pautan yang anda kongsi** dalam dialog Kongsi. Pautan Nextcloud boleh mempunyai kata laluan dan tarikh luput. Pautan S3 bertahan 1 hingga 7 hari, dan anda tidak boleh menghentikannya lebih awal. Lolly tidak menyimpan salinan fail atau log masuk anda pada pelayan. [Privasi](/info/privacy.html#every-network-request-the-app-can-make) menyenaraikan apa yang diterima oleh setiap perkhidmatan.
:::

::: details Kelulusan dan penghantaran dengan Lolly Work (pilihan)
[Organisasi yang menggunakan Lolly Work](/info/organisation.html) boleh memilih format dan tetapan yang dilihat oleh ahlinya. Apabila fail memerlukan kelulusan, **Minta kelulusan** menggantikan **Muat turun**.

Lolly Work juga boleh menghantar fail ke destinasi S3, WebDAV dan HTTP, dengan langkah kelulusan, resit dan rekod audit. Penghantaran itu menghantar fail ke perkhidmatan organisasi. Muat turun biasa kekal pada peranti anda. Pengendali boleh membaca [panduan penghantaran](/info/work-delivery.html) serta [Kelompok dan automasi CLI](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details Id format untuk pautan dan CLI
Dalam pautan, gunakan `format=png`. Pada [baris perintah](/info/cli.html), gunakan `--export=png`. [Pautan yang bertindak apabila dibuka](/info/url-export.html#every-format-value) menyenaraikan setiap nilai. Baris perintah juga menerima `svgz`, `wmf`, `bmp`, `aac`, `ogg` dan `flac`, dan format pakej `rpm` dan `tar.gz` meletakkan fail dalam pakej Linux.
:::
