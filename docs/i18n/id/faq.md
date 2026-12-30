# Tanya & jawab

Pertanyaan yang sering diajukan, dirender sebagai akordeon di `/info/start/faq.html`.

**Cara memelihara:** setiap judul `##` di bawah adalah pertanyaan. Semua yang ada di bawah judul,
sampai `##` berikutnya, adalah jawabannya. Jawaban menggunakan markdown ringan situs ini:
pisahkan paragraf dengan baris kosong. Tambahkan, hapus atau susun ulang pertanyaan di sini dan
jalankan ulang `pnpm run build:info` (atau `pnpm run dev:web`).
Build mengabaikan semua yang ada di atas `##` pertama (judul ini dan catatan ini).

Urutannya mengikuti kebutuhan pengguna baru: konsekuensinya lebih dulu, lalu file Anda, lalu mendapatkan
dan menjalankan Lolly, lalu organisasi, lalu cara pembuatannya. Anchor setiap pertanyaan
dibuat dari pertanyaan bahasa Inggris pada posisi yang sama, jadi terjemahan mempertahankan
urutan bahasa Inggris.

## Mengapa gratis? Apa konsekuensinya?

**Kami membuat Lolly untuk kami sendiri.** SUSE memerlukan ribuan file yang sesuai merek, dibuat tanpa menyerahkan apa pun ke layanan luar. Jadi kami membuat alat yang melakukan semuanya di perangkat, lalu merilisnya sebagai open source, seperti semua hal lain yang kami buat. Kami terus memeliharanya karena kami menggunakannya setiap hari. **Tidak ada kewajiban:** semua yang ada di sini berfungsi dengan atau tanpa kami.

Setiap versi yang dirilis tetap memiliki lisensi sumber terbukanya, jadi tidak ada yang bisa menarik kembali salinan yang sudah Anda pakai.

## Seberapa banyak yang tetap ditutup SUSE? (alias kapan aksesnya akan ditarik sepihak)

Mesin, aplikasi, skema dan alat umum adalah sumber terbuka. SUSE menjaga agar merek dagangnya, alat bermereknya dan pekerjaan yang menghubungkan Lolly ke sistem TI SUSE sendiri tetap privat.

Ketika perusahaan lain menutup sumber Linux enterprise-nya pada 2023, SUSE ikut mendirikan [OpenELA](https://openela.org) agar kode itu tetap terbuka.

## Mengapa namanya "Lolly Tools"?

Di Australia, Selandia Baru dan Britania, lolly berarti permen. Sebuah alat menunggu sampai Anda mengambilnya, dan Lolly tidak berjalan atau mengawasi Anda di antara pemakaian.

## Mengapa semuanya hijau?

lolly.tools terbuka dengan [Lolly Demo](/info/lolly-demo.html), sistem desain contoh yang warna utamanya hijau. Pilih [colourway](/info/colourways.html) lain, atau beralih ke sistem desain Anda sendiri di [Pengaturan → Sistem desain](/#/settings?focus=design-systems-section).

## Bisakah saya menggunakan merek sendiri?

Ya. **Lolly Design System Setup** (`#/start`) membuat sistem desain dari satu warna, file token desain atau desain jadi. Semua alat lalu memakai sistem desain itu. [Masukkan merek Anda](/info/quickstart.html#put-your-brand-in) menunjukkan langkah-langkahnya.

Sistem desain dari organisasi Anda memiliki gembok dan hanya bisa dibaca. Buat salinan yang dapat diedit untuk mengubahnya.

## Di mana karya yang saya buat kemarin?

- **Anda menekan Simpan atau Simpan sebagai:** buka **Proyek** di layar beranda, di browser atau aplikasi yang sama.
- **Anda hanya menekan Unduh:** cari di folder unduhan Anda, lalu di **Aset**.

[Temukan dan pulihkan karya Anda](/info/find-your-work.html) membahas semua kemungkinan.

## Saya menutup tab. Apakah pekerjaan saya hilang?

Pekerjaan tersimpan ada di **Proyek**. Beberapa alat [menyimpan selagi Anda bekerja](/info/find-your-work.html#which-tools-save-as-you-work), dan pekerjaannya yang belum disimpan juga ada di **Proyek**. Di alat lain, pekerjaan yang belum disimpan hilang saat Anda menutup tab, jadi tekan **Simpan sebagai** lebih dulu.

## Bagaimana cara mengganti bahasa?

Buka menu di sudut atas layar beranda dan pilih **Bahasa**. Lolly memiliki 27 bahasa. Panduan ini memiliki tombol bahasa sendiri di samping kotak pencarian.

## Bagaimana cara menghapus latar belakang foto?

Tambahkan fotonya ke **Aset**, buka foto itu dan pilih **Hapus latar belakang…**. Lolly menyimpan salinan yang sudah dipotong, dan fotonya tetap di perangkat Anda. Untuk latar polos, pilih **Kunci warna**. Cara itu tidak memerlukan unduhan.

## Bisakah saya membagikan pekerjaan sebagai file alih-alih tautan?

Ya. Pilih file **.lolly** di dialog Bagikan jika karyanya memuat foto Anda sendiri atau banyak teks. Satu file berisi desain, gambarnya dan, jika Anda mau, alatnya.

Nama Anda hanya disertakan jika profil Anda mengizinkannya. Karya seni berlisensi tidak disertakan kecuali Anda sendiri yang menyertakannya. [Membagikan karya Anda](/info/using.html#sharing-your-work) menjelaskan setiap pilihan.

## Apa fungsi detail profil saya?

Detail ini mengisi alat yang memintanya, seperti nama di lencana. Detail tetap di perangkat Anda dan tidak masuk ke file Anda kecuali Anda mengaktifkan opsi itu. [Privasi](/info/privacy.html) mencantumkan apa yang dikirim Sync dan Lolly Work.

## Bagaimana cara mendapatkan aplikasi seluler atau desktop?

[Lolly di perangkat Anda](/info/install.html) memiliki panduan dan unduhan untuk setiap ponsel, tablet dan komputer.

Organisasi Anda juga bisa membangun salinan aplikasinya sendiri: lihat [Panduan Build](/info/build-guide.html).

## Lolly mengatakan perlu WebGPU. Apa yang bisa saya lakukan?

Lolly menggambar dengan WebGPU, fitur grafis di browser terkini. Coba langkah ini secara berurutan:

1. Perbarui browser Anda.
2. Aktifkan akselerasi grafis atau perangkat keras di pengaturan browser, lalu mulai ulang browser.
3. Gunakan [browser yang sudah diuji](/info/supported-environments.html).
4. Di Mac, iPhone atau iPad, [instal aplikasinya](/info/install.html).

## Bisakah Lolly menyunting dan merender file Figma, Penpot, Illustrator atau InDesign saya?

Ya. Di **Lolly Design**, pilih **Impor desain** dan pilih filenya: Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** atau **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, dokumen Affinity atau **SVG apa pun**. Anda tidak memerlukan akun, plugin atau lisensi aplikasi desain.

Teks tetap bisa disunting dan gambar masuk ke pustaka Anda. [Impor desain](/info/design-import.html) mencantumkan apa yang masuk dari setiap aplikasi.

## Bisakah dua orang mengerjakan desain yang sama tanpa internet?

Ya, di jaringan yang sama, termasuk hotspot ponsel. Satu orang membagikan undangan berupa tautan, kode QR atau kode pendek, dan yang lain menerimanya. Untuk orang di jaringan yang berbeda, gunakan Lolly Work. Lihat [Bekerja bersama](/info/collaborate.html).

## Bagaimana cara mengaktifkan atau menonaktifkan fitur?

Buka [Pengaturan → Opsi tambahan](/#/settings?focus=feature-flags-section) dan gunakan sakelarnya. Organisasi Anda bisa mengatur sebagian untuk Anda, dan yang seperti itu diberi label.

## Apa perbedaan utilitas dan alat?

Alat membuat sesuatu yang baru. Utilitas melakukan satu tugas pada file yang sudah Anda miliki, seperti mengompres PDF, mengonversi foto atau menghapus data tersembunyi. File Anda tetap di perangkat Anda, jadi kontrak atau foto keluarga tidak dikirim ke situs web yang tidak Anda kenal. [Lihat utilitas](/info/utilities.html).

![Tab Utilitas, dengan kartu untuk Lolly Compare, Lolly Convert, Prepare for sharing dan Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## Bisakah organisasi kami menggunakan SSO, proyek bersama dan persetujuan?

Ya, dengan **Lolly Work**, server sumber terbuka yang dijalankan organisasi Anda. Lolly Work menambahkan single sign-on, proyek dan aset bersama, persetujuan dan catatan audit.

Jika organisasi Anda sudah memiliki Lolly Work, baca [Gunakan Lolly di organisasi Anda](/info/organisation.html). Untuk menyiapkan server, mulai dengan [Deployment Lolly Work](/info/work-deployment.html).

## Hambatan apa yang bisa saya hadapi saat mengadopsi Lolly?

Mengubah cara kerja tim butuh waktu lebih lama daripada instalasinya. Harus ada yang menyiapkan sistem desain dan templat pertama. Mulailah dengan satu karya yang sering dibuat tim Anda, lalu bandingkan versi lama dengan yang baru.

[Adopsi dan tata kelola](/info/adoption-governance.html) membahas peran, uji coba dan apa yang perlu diukur.

## Apakah Lolly dibuat dengan "vibe coding"?

Manusia dan model AI membangun Lolly bersama-sama. Seorang manusia merancang arsitekturnya, meninjau kodenya dan mengarahkan visualnya. Beberapa model dari perusahaan yang berbeda membantu kode, riset dan, di banyak tempat, isinya.

Peringatan keamanan tingkat tinggi atau kritis pada dependensi Lolly menghentikan rilis. Pengecualian memerlukan persetujuan dan alasan tertulis. [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) mencantumkan pengecualian saat ini dan menjelaskan cara melaporkan kerentanan.

Proses build juga menolak kata-kata yang terbaca seperti buatan mesin di komentar kode, aplikasi dan dokumentasi ini, agar teksnya tetap lugas. Efek sampingnya, detektor mungkin lebih sulit mengetahui teks mana yang ditulis model. Itu bukan tujuan kami.

**Pengungkapan AI generatif:**

- **Kode yang ditulis LLM:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (daftar ini dapat bertambah)
- **Penelusuran dengan LLM:** Gemini 3.1, Fable, Codex Astra
- **Dokumentasi:** Sonnet 5
- **Pustaka open source:** Penulis masing-masing, dicantumkan dalam SBOM, komentar dan header file

Daftar ini tidak mencakup model yang disertakan langsung dalam Lolly.

**Klaim manusia:**
- **Pengembangan ide, peninjauan dan umpan balik:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, Penpot Community, Tim Hildred (daftar tidak lengkap)
- **Arsitektur, arahan artistik & pembersih konten asal-asalan:** Andy Fitzsimon

## Ke mana perginya alat bermerek SUSE?

Semuanya ada di repositori privat, karena memuat merek dagang SUSE. Salinan publik Lolly memiliki alat umum dan sistem desain kosong untuk Anda isi.

## Apa rasa logo Lolly itu?

Limau, mint atau apel, tergantung siapa yang ditanya.

## Apa yang dimaksud Lolly dengan kedaulatan konten?

Anda mengendalikan cara konten Anda dibuat, disimpan dan dipindahkan, serta sistem mana yang dilaluinya. [Kedaulatan konten](/info/content-sovereignty.html) menjelaskan setiap kendali dan batasnya.

## Bisakah kami tetap menggunakan DAM yang ada?

Ya. DAM yang didukung dapat tetap menjadi sumber data acuan sementara Lolly Work menghubungkan aset terpilih ke alat Lolly. Akses sumber, suntingan yang diizinkan, hak penggunaan dan persetujuan keluaran jadi merupakan keputusan yang terpisah. [Gunakan Lolly dengan DAM Anda yang ada](/info/use-with-dam.html) menjelaskan pengaturannya, dan [pengalaman SUSE dengan Brandfolder](/info/suse-brandfolder.html) mencatat keberhasilan penggunaan selama adopsi.
