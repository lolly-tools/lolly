# Ekstensi browser

Halaman web tidak dapat membaca piksel situs web lain. Di browser berbasis Chromium (Chrome, Edge, Brave, Arc atau Opera, mulai dari Chrome 111), ekstensi gratis **Lolly URL Screenshot** memungkinkan aplikasi web Lolly mengambil tangkapan layar halaman dengan metode penangkapan yang sama seperti aplikasi desktop. Dengan ekstensi terinstal:

- **[Lolly URL Screenshot](/t/url-shot)** menyimpan halaman yang Anda susun sebagai file;
- alamat web yang ditempelkan ke slot gambar dapat menjadi tangkapan layar halaman tersebut, dengan **Screenshot this page**;
- sumber **Website** di [Lolly Design System Setup](/info/brand-studio.html) dapat membaca satu halaman untuk memulai design system.

Anda menyetujui setiap permintaan, dan aplikasi desktop melakukan pekerjaan yang sama tanpa ekstensi.

<!--i:eti-checklist-->
## Sebelum menginstal

Tanpa ekstensi, **Lolly URL Screenshot** tetap terbuka dan Anda bisa menyusun tangkapan layar. Catatan di bagian atas kontrol alat menjelaskan apa yang belum ada.

![Catatan alat URL Screenshot yang menawarkan ekstensi, ditampilkan saat penangkapan ke file tidak memiliki host untuk menjalankannya](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&cropSelector=%23capture-hint-notice&dark=1&filename=exp-url-shot-notice)

Setiap kontrol berfungsi tanpa ekstensi: URL tujuan, kedalaman gulir, waktu tunggu hingga halaman stabil, batas pemotongan dan pewarnaan ulang. Hanya penangkapannya yang memerlukan ekstensi.

![Kontrol Lolly URL Screenshot dengan URL tujuan, kedalaman gulir, waktu tunggu hingga halaman stabil dan batas pemotongan, semuanya dapat digunakan sebelum ekstensi tersedia](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot%3Furl%3Dhttps%3A%2F%2Flolly.tools%26scrollDepth%3D0.3%26waitMs%3D1200&width=1440&height=2200&dpi=192&waitMs=2400&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&walker=1&dark=1&filename=fq-url-shot-controls)

<!--i:eti-download-->
## Instal

**Muat sendiri (pengembang).** Kode sumber ekstensi ada di repositori di `shells/chrome-extension/`. Langkah pengemasan membangun paket produksi dari folder itu. Paket itu berfungsi dengan Lolly di `https://lolly.tools`, dan di [alamat ruang kerja mana pun yang Anda tambahkan](#use-the-extension-with-your-own-lolly).

1. Jalankan `pnpm run pack:chrome-extension`. Perintah ini membuat paket di `dist/chrome-extension/`.
2. Buka `chrome://extensions`.
3. Aktifkan **Developer mode** (kanan atas).
4. Klik **Load unpacked** dan pilih folder `dist/chrome-extension/`.
5. Muat ulang tab Lolly. Lolly mendeteksi ekstensi saat halaman dimuat, dan perintah "Get the extension" menghilang. **Lolly URL Screenshot** (di Utilities) kemudian dapat menyimpan tangkapan ke file dan berfungsi dalam mode Lolly Batch.

::: details Untuk server pengembangan lokal, atau folder sumber
Untuk server pengembangan lokal, jalankan `pnpm run pack:chrome-extension:dev` dan muat `dist/chrome-extension-dev` sebagai gantinya. Paket tersebut juga menerima `http://localhost:5173` dan memiliki **Development** dalam namanya.

Memuat folder `shells/chrome-extension/` langsung juga berfungsi untuk tangkapan layar PNG. Folder itu tidak memiliki penelusuran halaman, yang ditambahkan pada langkah pengemasan. SVG dari folder itu berisi tangkapan layar, bukan bentuk.
:::

<!--i:eti-link-->
## Gunakan ekstensi dengan Lolly Anda sendiri

Jika organisasi Anda menjalankan Lolly sendiri, seperti `https://brand.example.com`, tambahkan alamat itu sekali. Anda memerlukan ekstensi versi 0.6.0 atau yang lebih baru.

1. Buka Lolly organisasi Anda di sebuah tab.
2. Klik tombol **Lolly URL Screenshot** di bilah alat browser. Halaman **Lolly workspaces** terbuka dengan alamat yang sudah terisi.
3. Tekan **Add workspace**. Chrome bertanya apakah ekstensi boleh mengakses situs itu. Pilih **Allow**.
4. Muat ulang tab Lolly.

Alamat harus persis: `https://brand.example.com` tidak mencakup subdomain atau port lain. Gunakan alamat `https://`. `http://` biasa hanya berfungsi untuk server di komputer Anda sendiri, seperti `http://localhost:8787`.

Menambahkan alamat berarti situs itu boleh meminta. Setiap permintaan tetap membuka jendela persetujuan dan tetap memerlukan **Approve once** masing-masing. Tekan **Hapus** di halaman yang sama agar sebuah alamat tidak bisa meminta lagi. Akses Chrome ke situs itu dikembalikan pada saat yang sama.

<!--i:eti-user-check-->
## Yang terjadi saat Lolly meminta

![Tab Lolly meminta satu halaman dan Anda menekan Approve once di jendela persetujuan ekstensi. Tab latar belakang terbuka, membaca halaman dan menutup. Lalu tab Lolly menerima hasilnya.](/info/diagrams/concepts/extension-request.svg)

1. **Lolly meminta.** Skrip kecil memungkinkan Lolly mendeteksi ekstensi, sehingga tangkapan layar atau pembacaan halaman dapat dimulai tanpa pengaturan lagi.
2. **Anda menyetujui.** Ekstensi membuka jendelanya sendiri, **Approve page request**. Jendela itu menampilkan situs yang meminta, apakah yang diminta tangkapan layar atau isi halaman, dan alamat halamannya. Tidak ada yang dibaca sampai Anda menekan **Approve once**. **Cancel**, atau menutup jendelanya, mengakhiri permintaan.
3. **Chrome bertanya satu kali per situs.** Saat pertama kali Anda menyetujui permintaan untuk sebuah situs, Chrome juga menanyakan apakah ekstensi boleh mengakses situs itu. Chrome mempertahankan akses itu setelah Anda mengizinkannya, tetapi setiap permintaan berikutnya tetap memerlukan **Approve once** sendiri.
4. **Halaman dibaca di tab latar belakang.** Ekstensi membuka halaman tujuan di tab latar belakang, menangkapnya melalui DevTools Protocol (`Page.captureScreenshot` yang sama dengan yang dipakai aplikasi desktop), menutup tabnya dan menyerahkan hasilnya ke tab Lolly yang meminta.

::: details Cara kerja tangkapan SVG
Untuk **SVG**, ekstensi menelusuri halaman, bukan memotret layarnya. Skrip yang dikemas bersama ekstensi membaca tata letak halaman di tab latar belakang dan mengubah halaman menjadi bentuk dan teks outline. Filenya tetap tajam pada ukuran apa pun dan setiap bagiannya tetap bisa disunting. Gambar di halaman tetap berupa gambar. Apa pun yang digambar halaman dengan kanvas, video atau efek yang tidak dapat dinyatakan SVG disalin dari tangkapan layar pada saat yang sama. Lolly memeriksa hasilnya terhadap tangkapan layar itu. Jika keduanya terlalu berbeda, SVG berisi tangkapan layarnya.

Untuk membuat kontur teks dengan jenis huruf halaman itu sendiri, ekstensi menyerahkan file font yang dimuat halaman kepada Lolly. Chrome tidak menyimpan byte font di tempat yang dapat dibaca ekstensi, sehingga ekstensi meminta setiap font kepada halaman sekali lagi. Browser Anda biasanya menjawab dari cache-nya, dan kebijakan keamanan halaman itu sendiri tetap berlaku untuk permintaan tersebut.
:::

Persetujuan mencakup satu permintaan dan kedaluwarsa setelah 30 detik. Hanya satu permintaan yang dapat menunggu atau berjalan pada satu waktu, dan permintaan yang disetujui berhenti setelah 55 detik. Jika halaman Lolly ditutup atau berubah, atau halaman tujuan berpindah ke situs lain, permintaan dibatalkan.

::: warning Penangkapan menggunakan sesi browser Anda
Halaman dimuat dengan sesi browser Anda, sehingga halaman yang telah Anda masuki dapat menampilkan informasi pribadi dalam hasilnya.
:::

Penangkapan berjalan di browser Anda pada jaringan Anda, sehingga `localhost` dan situs internal berfungsi. Hasil tangkapan tidak diunggah. Satu-satunya lalu lintas jaringan adalah browser Anda memuat halaman yang Anda minta dan, untuk SVG, file font halaman tersebut untuk kedua kalinya.

Saat penangkapan berjalan, Anda mungkin melihat banner *"…started debugging this browser"* sebentar di tab sementara. Banner berasal dari DevTools Protocol dan menghilang setelah tangkapan selesai.

<a id="reading-a-site-for-design-system-setup"></a>
<!--i:eti-globe-->
## Membaca situs untuk Lolly Design System Setup

Sumber **Website** di Lolly Design System Setup memulai design system dari situs yang sudah Anda miliki. Di browser Chromium, ekstensi membaca halaman. Di aplikasi desktop, aplikasi mengambil halaman itu sendiri. Di browser tanpa ekstensi, kartu Website tidak ditawarkan.

- **Satu alamat, satu halaman.** Setelah Anda menyetujui, ekstensi membuka halaman di tab latar belakang yang sama jenisnya, membaca markup yang dirender, teks stylesheet dan beberapa gambar ikon dan logo, lalu menutup tab. Ekstensi tidak mengikuti tautan atau merayapi situs.
- **Stylesheet yang dihosting di tempat lain** (CDN atau layanan font) juga diambil, karena berisi warna dan jenis huruf halaman. Permintaan lintas origin dikirim tanpa cookie Anda. Permintaan dari origin yang sama menggunakan cookie Anda, seperti yang dilakukan halaman.
- **Semuanya dibatasi**, dengan batas jumlah stylesheet dan gambar serta byte, sehingga halaman berbahaya atau yang sebagian rusak mengembalikan materi parsial alih-alih macet.
- **Penguraian dilakukan di perangkat Anda.** Byte langsung dikembalikan ke tab Lolly yang meminta, yang mengubahnya menjadi warna, jenis huruf dan logo.

Menempelkan alamat hanya mengisi field. Tidak ada yang dibaca sebelum Anda memulai pembacaan dan menekan **Approve once**.

<!--i:eti-lock-->
## Izin

`manifest.json` milik ekstensi mencantumkan empat izin, ditambah akses situs yang dimintanya satu situs pada satu waktu. File itu menetapkan `minimum_chrome_version: 111`, dan versi saat ini adalah 0.6.0.

| Izin | Kegunaannya | Kapan diberikan |
|---|---|---|
| `debugger` | Mengendalikan tab latar belakang melalui DevTools Protocol, yang mengambil tangkapan layar dan, untuk SVG, menelusuri halaman. | Saat instalasi |
| `tabs` | Membuka tab latar belakang sementara dan menutupnya setelah itu, serta memeriksa bahwa halaman Lolly dan halaman tujuan tidak berpindah sejak Anda menyetujui. | Saat instalasi |
| `scripting` | Menjalankan pembaca satu halaman di dalam situs yang Anda sebutkan, untuk sumber Website, dan memungkinkan ekstensi menjawab Lolly di alamat ruang kerja yang Anda tambahkan. | Saat instalasi |
| `storage` | Mencatat id tab yang dibukanya, hanya di penyimpanan sesi, sehingga tab tetap ditutup jika browser menangguhkan ekstensi di tengah pembacaan. Dihapus saat dimulai berikutnya. Izin ini juga menyimpan alamat ruang kerja yang Anda tambahkan, hanya di perangkat ini. | Saat instalasi |
| `optional_host_permissions: ["http://*/*", "https://*/*"]` | Akses situs, tidak diberikan saat instalasi. Saat Anda menekan **Approve once**, ekstensi meminta Chrome akses ke satu situs dalam permintaan itu. Menambahkan ruang kerja meminta akses ke alamat tersebut. | Saat pertama kali Anda menyetujui permintaan untuk situs itu atau menambahkan ruang kerja itu, setelah Chrome bertanya kepada Anda |

Ekstensi hanya membaca halaman yang Anda setujui. Ekstensi tidak membaca atau mengirim data penjelajahan Anda.

<!--i:eti-help-->
## Pemecahan masalah

- **Masih melihat “Get the extension”?** Muat ulang tab Lolly.
- **Tidak terjadi apa-apa di situs ini?** Ekstensi berfungsi di `https://lolly.tools` dan di alamat ruang kerja yang Anda tambahkan. Untuk Lolly yang dihosting sendiri, [tambahkan alamatnya](#use-the-extension-with-your-own-lolly), lalu muat ulang tab. Paket pengembangan juga menerima `http://localhost:5173`.
- **Pengambilan gambar gagal?** Pastikan URL dapat dijangkau dan diawali `http://` atau `https://`. Beberapa halaman memblokir pengambilan otomatis. Jika Anda menekan **Batalkan**, menutup jendela persetujuan atau menunggu lebih dari 30 detik, mulai pengambilan gambar lagi.
