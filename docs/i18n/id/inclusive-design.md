# Desain Inklusif

Anda dapat mengurangi gerakan, menaikkan kontras, memperbesar teks, menyembunyikan pratinjau berwarna-warni dan memakai Lolly dalam lebih dari 25 bahasa. Pengaturan ini mengubah aplikasi dan membiarkan ekspor Anda apa adanya.

*Terakhir diperbarui: 30 Desember 2026*

> **Etos kami.** Komunitas sumber terbuka mencakup kita semua. Perangkat lunak yang boleh
> dibaca, dijalankan dan diubah siapa pun baru layak disebut terbuka jika siapa pun benar-benar
> bisa memakainya, apa pun yang mereka lihat, dengar, pahami, ucapkan atau yakini. Karena itu kami
> memandang akomodasi sebagai bentuk perayaan, bukan kompromi: preferensi yang
> membuat Lolly lebih tenang, lebih ramai, lebih besar atau lebih akrab bagi seseorang bukanlah
> versi produk yang diturunkan. Itulah produknya, yang menemui satu orang lagi di antara kita
> di tempat mereka berada.

::: cards
- <!--i:eti-sliders--> **[Empat sakelar, satu kartu](#accessibility-settings)** Reduce motion, High contrast, Large text dan Hide colourful previews. Semuanya nonaktif sampai Anda mengaktifkannya, dan tidak satu pun menyentuh kanvas atau ekspor Anda.
- <!--i:eti-volume--> **[Lebih tenang atau lebih kaya](#turning-it-down-turning-it-up)** Redam antarmukanya, atau tambah suara dan musik. Setiap lapisan memiliki sakelarnya sendiri.
- <!--i:eti-globe--> **[Bahasa Anda](#your-language)** Lebih dari 25 bahasa, tata letak kanan ke kiri dan setiap bahasa tercantum dalam aksaranya sendiri.
:::

<!--i:eti-pen-tool-->
## Karya Anda tetap milik Anda

Lolly adalah alat kreatif: orang datang ke sini untuk membuat hal yang mewakili diri mereka. Itulah dasar aturan untuk setiap akomodasi di bawah: **menyesuaikan aplikasi tidak pernah mengubah karya Anda**.

Preferensi aksesibilitas mengubah gaya antarmuka Lolly sendiri: menu, kartu, navigasi dan huruf. Preferensi ini dirancang agar tidak pernah masuk ke kanvas alat atau tahap ekspor, dan pengujian otomatis menggagalkan build jika gaya sebuah preferensi sampai menyentuh keduanya.

<!--i:eti-sliders-->
## Pengaturan aksesibilitas

Lolly mengikuti sinyal dari platform, seperti mode gelap sistem dan preferensi pengurangan gerakan. Kolom formulir juga mengikuti mode kontras tinggi dan warna paksa milik sistem, dan aplikasi iPhone dan iPad mengikuti ukuran teks sistem. Selain itu, Lolly menyediakan empat preferensi opsional sendiri, dalam satu kartu sederhana di **Pengaturan**:

- <!--i:pause--> **Reduce motion** mematikan transisi, pergeseran dan hiasan animasi di aplikasi. Preferensi ini tidak pernah menimpa pengaturan pengurangan gerakan di sistem operasi Anda: salah satu saja sudah cukup untuk menenangkan aplikasi, dan mematikan sakelar Lolly mengembalikan pilihannya ke pengaturan sistem. Saat aktif, usapan dalam mode presentasi tetap mengganti slide, tanpa slide mengikuti jari Anda. Ekspor animasi tetap bergerak persis seperti rancangannya.
- <!--i:sunburst--> **High contrast** mempertegas garis tepi, teks dan cincin fokus di sekeliling karya Anda. Kata-kata yang digambar dengan warna utama sistem desain Anda mencapai APCA Lc 75, dan cincin fokus keyboard menebal menjadi 3px dengan pita warna halaman di setiap sisinya. Warna merek dan kanvas Anda tetap persis seperti yang Anda atur.
- <!--i:font--> **Large text** memperbesar huruf dan ikon aplikasi seperlima kali, dan baris atas serta kontrol standar ikut membesar agar muat. Dokumentasi juga mengikutinya, di aplikasi dan di lolly.tools/info. Pada iPhone atau iPad dengan ukuran teks sistem yang lebih besar, yang lebih besar di antara keduanya yang berlaku.
- <!--i:eyeoff--> **Hide colourful previews** mengganti gambar pratinjau di galeri dengan kartu ikon dan teks yang tenang, dan melembutkan thumbnail proyek dengan memangkas separuh warna dan kontrasnya, sehingga tetap dikenali tanpa keramaian warna. Warna penuh kembali begitu Anda masuk ke sebuah alat, jadi gambar yang ramai hanya muncul di tempat yang Anda pilih untuk bekerja.

![Kartu Aksesibilitas di Pengaturan: empat sakelar sederhana - Reduce motion, Hide colourful previews, High contrast dan Large text - masing-masing dengan tips bantuan, lalu pilihan Tangan dominan Kanan atau Kiri dan sakelar Suara dengan penggeser Sound shape](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Da11y-section&width=430&height=900&dpi=192&waitMs=2000&scrollDepth=1300&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D&walker=1&format=svg&cropSelector=.profile-card--a11y&dark=1&filename=incl-a11y-card)

::: details Yang dibuat diam oleh Reduce motion
Dengan Reduce motion, baik dari sistem maupun dari sakelar Lolly sendiri:

- sapaan pada kunjungan pertama langsung menampilkan lolipop yang sudah jadi, tanpa menggambarnya;
- logo Lolly tetap diam saat membaca file atau menerapkan tampilan, dan hewan bergaris di ruang kosong tetap diam;
- sampul galeri animasi menahan satu frame, dan di ponsel Cover Flow tidak memberi getaran saat sampul melewati bagian tengah;
- angka zoom di Design langsung berubah tanpa bergulir;
- visualisator pemutar Neurospicy tidak dimulai, dan meteran levelnya tetap datar;
- tombol acak di music generator tidak lagi berputar;
- Jelly effects dan Wobbly windows, jika Anda mengaktifkannya, mengikuti pengaturan yang sama;
- halaman dokumentasi membaca sakelar yang sama.
:::

Kartu yang sama memuat **Tangan dominan**. Pada ponsel lipat, iPhone Duo atau layar sentuh yang hampir persegi, tempat Lolly menampilkan alat dalam dua panel, kontrol berada di sisi yang jauh dari tangan yang Anda pakai menggambar ([Ponsel lipat dan iPhone Duo](/info/using.html#foldables-and-iphone-duo)).

Anda bisa mengaturnya sekarang juga: [buka pengaturan Aksesibilitas Anda](/#/settings?focus=a11y-section). Di Pengaturan, Aksesibilitas memiliki entri sendiri di daftar samping, dan pencarian aplikasi menemukan setiap sakelar lewat kata yang biasa dicari orang, seperti gerakan, kontras atau teks lebih besar, sehingga orang yang nyaris tidak bisa membaca halaman ini pun tetap dapat menemukan sakelarnya.

Di luar preferensi itu, aplikasi dibangun agar berfungsi dengan keyboard dan pembaca layar:

- **Nama dan status.** Kontrol memiliki nama yang dapat diakses dan status tertekan, dan perubahan diumumkan kepada pembaca layar.
- **Jalur keyboard.** Tautan **Lewati ke konten** memindahkan fokus ke isi halaman. Overlay tertutup dengan Escape, alat gambar merespons satu tombol, tombol panah menggeser apa pun yang Anda pilih, dan fokus keyboard terlihat, lebih tegas lagi dalam kontras tinggi.
- **Cover Flow.** Saat Anda menggerakkan Cover Flow di galeri, pembaca layar mengumumkan alat yang berada di tengah dan posisinya, seperti “Bagan, 2 dari 6”, setelah sampulnya berhenti.
- **Sapaan pada kunjungan pertama.** Sapaan ini berupa kartu kecil di sudut galeri, bukan dialog, jadi tidak mengambil fokus: keyboard mencapai tombolnya sesuai urutan baca, dan Escape menutupnya.
- **Membuka dokumen tersimpan.** Alatnya baru diumumkan setelah editor menerima input, jadi apa pun yang langsung Anda ketik setelahnya tidak hilang. Kartu Opening menempatkan fokus pada judulnya, sehingga Spasi atau Enter yang tidak sengaja ditekan tidak membatalkan pembukaan.
- **Penggeser di ponsel.** Penggeser berbentuk penggaris di Lolly Darkroom pada ponsel adalah slider standar bagi teknologi bantu, dan merespons tombol panah, Page Up, Page Down, Home dan End.
- **Aksen yang terbaca.** Kata dan ikon yang digambar aplikasi dengan warna utama sistem desain Anda memakai corak yang terbaca pada rasio 4,5:1 atau lebih di permukaan aplikasi.

<!--i:eti-volume-->
## Meredam atau menambah

Orang neurodivergen bukan satu kelompok dengan satu kebutuhan. Otak yang kewalahan oleh dinding thumbnail berwarna-warni pada hari yang berat bisa jadi mencari rangsangan sensorik yang kuat di hari lain, jadi Lolly menyediakan keduanya, selalu atas pilihan Anda:

- <!--i:moon--> **Meredam.** Reduce motion dan Hide colourful previews menyederhanakan antarmuka menjadi ikon, teks dan satu warna aksen. Navigasinya tenang bagi orang dengan ADHD, orang autis dan orang dengan disleksia yang sulit memindai gambar yang padat dan beragam. Tidak ada yang Anda perlukan (favorit, penyematan, tindakan) yang dihilangkan dalam tampilan yang lebih tenang.
- <!--i:neurobeat--> **Menambah.** Mode Neurospicy adalah lapisan sensorik yang disengaja, dengan musik fokus yang digubah Lolly sambil diputar, mixer atmosfer dengan suara latar yang levelnya bisa diatur satu per satu, visualisator dan efek suara antarmuka, untuk orang yang paling fokus dengan rangsangan yang kaya. Mode ini nonaktif secara default dan tidak pernah berbunyi sebelum Anda memintanya.
- <!--i:sliders--> **Suara memiliki bentuk.** Sebagian orang tidak tahan dengan suara basah dan bergelembung, sebagian lain tidak tahan dengan detak dan goresan, jadi penggeser di bawah sakelar Suara menggeser setiap suara antarmuka di antara keduanya: tetesan bulat dan bass di ujung Bouba, detak kering dan logam di ujung Kiki, denting di antaranya. Setiap ujung tidak memakai bahan dari ujung yang lain, dan tidak ada suara antarmuka yang memakai suara manusia.
- <!--i:sliders--> **Suara bisa dipisahkan.** Setiap lapisan yang terdengar memiliki sakelarnya sendiri, jadi “visual tenang, suara kaya” dan sebaliknya sama-sama bisa.

![Kartu utilitas di layar selebar ponsel: ubin ikon dan teks yang tenang dan tetap memiliki tombol favorit, sematkan dan info](/t/url-shot?url=%2F%23%2Fu&width=430&height=900&dpi=192&waitMs=2400&scrollDepth=900&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D.gtile%7Bcontent-visibility%3Avisible%7D&format=svg&walker=1&cropSelector=.gtile--utility%5Bdata-tool-id%5D&dark=1&filename=incl-utility-card)

![Pemutar Neurospicy yang tertambat di atas aplikasi: judul lagu dan kontrol putar dengan tombol volumenya, volume Effects yang terpisah, dan mixer Atmosphere dengan Wind, Birdsong dan Crickets dinaikkan](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dplayer&width=1440&height=1700&dpi=192&waitMs=3200&css=%5Bdata-viz-canvas%5D%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-sec-head%3D%22atmosphere%22%5D%3Bwait%3A500&format=png&cropSelector=%23neuro-dock&dark=1&filename=incl-neuro-player)

![Visualisator terbuka di atas aplikasi, melukis musik sebagai bidang yang bergerak penuh, dengan kontrol putar dan volumenya sendiri](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dviz&width=1440&height=900&dpi=96&waitMs=2000&waitSelector=.audio-dock%5Bdata-demo-settled%5D&walker=1&format=svg&cropSelector=.audio-dock&css=.audio-dock%20*%7Bbackdrop-filter%3Anone%21important%7D&dark=1&filename=incl-neuro-viz)

<!--i:eti-globe-->
## Bahasa Anda

- <!--i:globe--> Antarmuka dan dokumentasi Lolly diterjemahkan ke lebih dari 25 bahasa, dan kami **memprioritaskan bahasa menurut jumlah penuturnya**, bukan menurut pendapatan pasar: bahasa Hindi, Bengali, Urdu dan Indonesia hadir dalam gelombang yang sama dengan bahasa Prancis dan Jerman.
- <!--i:convert--> Aksara yang ditulis dari kanan ke kiri, seperti Arab, memiliki tata letak kanan ke kiri sepenuhnya.
- <!--i:layers--> Setiap bahasa berdiri sendiri, tidak saling menggantikan. Bahasa Indonesia dan Melayu adalah katalog terpisah, bahasa Tionghoa Tradisional dan Sederhana adalah katalog terpisah, dan atribut bahasa diatur sebelum halaman pertama kali digambar, sehingga aksara Han dan font cadangannya tampil benar untuk bahasa Anda, bukan bentuk yang sekadar mirip.
- <!--i:checklist--> Menu bahasa mencantumkan setiap bahasa dengan nama dan aksaranya sendiri, dan dapat diurutkan menurut jumlah penutur, jadi Anda tidak perlu tahu nama Inggris bahasa Anda untuk menemukannya. Jika bahasa browser Anda berbeda dari bahasa Lolly, sapaan pada kunjungan pertama juga menawarkan pilihan bahasa.

Teks baru sampai ke bahasa lain pada putaran terjemahan berikutnya. Teks yang ditambahkan sejak putaran terakhir tetap dalam bahasa Inggris sampai saat itu.

![Pengaturan tampilan dalam bahasa Arab di layar selebar ponsel: tata letak kanan ke kiri yang utuh, bukan sekadar hasil pencerminan](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dappearance-section%26lang%3Dar&width=430&height=900&dpi=192&waitMs=2200&scrollDepth=950&css=.welcome-dialog%2C.personalize-nudge%2C.profile-appearance-sub%2C.profile-card--appearance%20.help-tip-host%2C%23default-view-pref%7Bdisplay%3Anone!important%7D&walker=1&format=svg&cropSelector=.profile-card--appearance&dark=1&filename=incl-profile-rtl)

<!--i:eti-users-->
## Inklusi budaya

- <!--i:palette--> lolly.tools terbuka dengan [Lolly Demo](/info/lolly-demo.html), sistem desain demo milik Lolly, dan Lolly Starter yang netral hanya berjarak satu pergantian. Lolly dibuat agar identitas, palet dan huruf Anda sendiri menggantikan milik kami dalam hitungan menit.
- <!--i:pentool--> Font yang diunggah dan font Google dibentuk dengan benar di berbagai aksara, sehingga nama, diakritik dan teks non-Latin diekspor sebagai outline yang digambar dengan tepat, bukan sebagai kotak kosong atau huruf pengganti. Aksara yang belum memiliki font di Lolly, seperti Tamil, Etiopik atau Suryani, masuk ke PDF, EPS atau WMF sebagai gambar kata-katanya; [catatan rilis 1.2.0](https://github.com/lolly-tools/lolly/releases/tag/v1.2.0) mencantumkan kasusnya.
- <!--i:sparkle--> Emoji dalam teks Anda digambar dari set yang Anda pilih, bukan dari set yang kebetulan ada di mesin, dan setiap set memiliki kreditnya sendiri. Saat merek mewarnai ulang emoji, warna kulit, bendera dan simbol kustom mempertahankan warnanya sendiri secara default.
- <!--i:people--> Teks kami menghindari idiom dan rujukan budaya yang sulit diterjemahkan, dan penerjemah menerima teks tanpa potongan markup.

<!--i:eti-monitor-->
## Yang diperlukan untuk menjalankan Lolly

Aplikasi web memerlukan WebGPU untuk dibuka: browser yang dapat membuat adaptor dan perangkat WebGPU, lewat HTTPS. Ini menyisihkan beberapa perangkat dan browser lama, dan Lolly menjelaskan syarat ini sebelum membuka alat. Pemberitahuannya mencantumkan browser yang bisa dipakai, dan [Lingkungan yang didukung](/info/supported-environments.html) mencantumkan apa yang sudah diperiksa.

<!--i:eti-shield-check-->
## Komitmen etis

- <!--i:lock--> **Privasi lewat arsitektur.** Pekerjaan Anda tetap di perangkat, tidak ada pelacak atau analitik dalam kodenya, dan beberapa titik kontak jaringan tercantum di [Kebijakan Privasi](/info/privacy.html). Preferensi aksesibilitas dan bahasa disimpan di perangkat Anda sendiri, dan hanya disalin ke cadangan atau salinan Sync yang Anda buat sendiri: disabilitas atau bahasa seseorang tidak pernah menjadi telemetri. Aplikasi memang mengambil terjemahan untuk bahasa Anda dari alamatnya sendiri, seperti bagian aplikasi lainnya.
- <!--i:server--> **Server organisasi terpisah.** Server Lolly Work, yang dijalankan organisasi untuk anggotanya, dapat menyimpan peristiwa penggunaan yang terdiri dari label seperti id alat, pada tingkat yang ditetapkan organisasi, dari klien yang dihubungkan organisasi. Aplikasi Lolly sendiri saat ini tidak mengirim satu pun, dan peristiwa itu tidak pernah memuat pengaturan aksesibilitas atau bahasa; lihat [Telemetri dan dasbor](/info/work-telemetry.html).
- <!--i:shieldcheck--> **Asal-usul.** Ekspor dapat memiliki Content Credentials, dan konten buatan AI diberi label sesuai kenyataannya. Audiens berhak tahu bagaimana sebuah media dibuat, dan kreator berhak atas alat yang dapat membuktikan bahwa karya itu milik mereka. Lihat [Sikap AI Kami](/info/ai-stance.html).
- <!--i:check--> **Tanpa pola menyesatkan.** Preferensi adalah sakelar sederhana yang nonaktif sampai Anda memilihnya, dan kebiasaan platform (pengguliran bawaan, pintasan browser, dialog standar) dihormati.
- <!--i:convert--> **Baik untuk pekerjaan semua orang.** Sifat yang membuat alat tetap bisa dipakai pada hari yang berat juga membuatnya lebih cepat di hari lainnya. Alat yang mengutamakan batasan hampir tidak menyita perhatian Anda untuk pilihan yang seharusnya sudah dibuat templat, dan rendering di perangkat membuat Anda tetap bisa bekerja dengan koneksi buruk atau mesin yang dibatasi. [Perbandingan Lolly](/info/positioning.html) menjelaskannya lebih panjang.

<!--i:eti-flask-->
## Pengujian menjaga janji ini

Desain inklusif di sini adalah kebijakan yang disertai pengujian. Engine, shell dan alat komunitas bersifat publik, jadi setiap klaim di halaman ini dapat diperiksa di kode sumbernya, dan pengujian menggagalkan build jika salah satunya dilanggar:

- setiap atribut aksesibilitas bersifat menambah, jadi tanpa mengaktifkan apa pun pengalaman biasa tidak berubah;
- tidak ada gaya preferensi yang menyentuh kanvas alat atau tahap ekspor;
- kedua salinan setiap preferensi di aplikasi selalu sejalan.

Jika sebuah akomodasi bertentangan dengan sebuah fitur, kami merancang ulang fiturnya. Saat pengaturan “sembunyikan pratinjau” ikut menyembunyikan tindakan di kartu utilitas, perbaikannya adalah mempertahankan tindakan itu.

Jika ada sesuatu di Lolly yang mengecualikan Anda, entah bahasa yang belum ada, momen yang membuat kewalahan atau asumsi yang kami tanamkan tanpa sadar, itu adalah bug. Beri tahu kami: [fitzy@suse.com](mailto:fitzy@suse.com).
