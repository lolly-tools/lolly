# Menemukan dan memulihkan pekerjaan Anda

Lolly menyimpan pekerjaan Anda di browser atau aplikasi yang Anda pakai. Temukan kasus Anda di tabel:

| Yang Anda lakukan | Tempat mencarinya |
|---|---|
| Menekan **Simpan sebagai** atau **Simpan** | [**Proyek**](#find-something-you-saved) |
| Menekan **Unduh** | [Folder unduhan](#find-a-file-you-downloaded) Anda, dan **Aset** |
| Tidak menyimpan, di [alat yang menyimpan selagi Anda bekerja](#which-tools-save-as-you-work) | **Proyek** dan [**Riwayat**](#go-back-to-an-earlier-version) |
| Tidak menyimpan, di alat lain | Tab tempat Anda bekerja, sampai Anda menutupnya |
| Menghapusnya di aplikasi | [**Sampah**](#get-back-something-you-deleted), selama 30 hari |

::: figure find-your-work-places
Tempat Lolly menyimpan pekerjaan Anda
:::

Saat [Sync](/info/sync.html) aktif, perangkat Anda yang lain juga memiliki pekerjaan Anda.

::: details Temukan karya bersama di Lolly Work (opsional)
Masuk ke Lolly milik organisasi Anda dan lihat di **Proyek → Proyek tim**. Anda melihat sesi yang boleh Anda akses, di perangkat apa pun. Dengan masuk saja, karya pribadi Anda tidak ikut kembali.

Dalam [kolaborasi kerja](/info/collaborate.html#collabs-through-lolly-work-optional), tunggu sampai muncul **Saved to work** sebelum Anda keluar. Jika sebuah proyek bersama tidak ada, pastikan Anda berada di ruang kerja yang benar, lalu tanyakan aksesnya kepada operatornya. Menghapus data browser tidak menghapus salinan di server organisasi.
:::

<!--i:eti-search-->
## Menemukan sesuatu yang Anda simpan

1. Tekan **Beranda** di kiri atas alat.
2. Buka tab **Proyek**, ikon folder di ponsel.
3. Buka folder proyeknya, atau ketik di bilah pencarian di bagian bawah layar.

Sebuah item memakai nama file yang Anda ketik, atau nama alatnya jika Anda tidak mengetik nama. Membuka item mengembalikan semua pengaturannya.

Jika Anda tidak menemukan sebuah item:

- Lihat di [Sampah](#get-back-something-you-deleted).
- Pencarian di sebuah folder mencakup folder itu dan subfoldernya. Pilih **Search all projects** untuk mencari di tempat lain.
- Browser lain, jendela privat atau perangkat lain dimulai dalam keadaan kosong. Gunakan [Sync](/info/sync.html) atau [pindahkan pekerjaan Anda](#move-your-work-to-another-device).
- Periksa akun dan ruang kerja yang sedang Anda buka.

::: details Bekerja dengan Proyek

- **Folder.** Masukkan sesi ke folder, dan folder ke folder lain. Seret petak ke folder atau pilih **Pindah ke…**. Sebuah pesan lalu menawarkan **Urungkan**.
- **Opsi tampilan**, tombol penggeser di kanan atas, memuat **Grid**, **Kartu** dan **Daftar**. Urutkan menurut nama, tanggal ditambahkan, terakhir diubah, ukuran atau, di dalam folder, alat.
- **Aset baru** membuka pemilih. Pilih **Templat** untuk mulai dari templat tersimpan.
- **Pilih beberapa** di desktop: centang petaknya, seret kotak di sekelilingnya atau Shift-klik. Lalu pilih **Render pilihan**, **Pindah ke…**, **Folder baru** atau **Hapus**.
- **Edit bersama** membuka dua hingga delapan sesi berdampingan. **Edit sebagai sheet** membuka pilihan apa pun sebagai baris di grid batch.
- **Render folder** mengekspor semua sesi dalam folder dan subfoldernya sebagai satu `.zip`.
- **Menu petak** memuat **Bagikan tautan**, **Ganti nama**, **Duplikat** dan **Pindah ke…**. Klik kanan petaknya, atau tekan **•••** di ponsel. Tautan tidak menyertakan gambar dari perangkat Anda. Lihat [Membagikan pekerjaan Anda](/info/using.html#sharing-your-work).
- **Lihat sesi** hanya menampilkan pekerjaan yang dibuat dengan alat tertentu. Centang alatnya di galeri lebih dulu.

![Opsi tampilan di Proyek](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## Jika Anda menutup tab atau meninggalkan alat

- **Anda menutup tab.** Pekerjaan yang belum disimpan hilang, kecuali di [alat yang menyimpan selagi Anda bekerja](#which-tools-save-as-you-work). Buka pekerjaan itu dari **Proyek**.
- **Anda memuat ulang halaman.** Pengaturan Anda kembali. Di alat yang tidak menyimpan selagi Anda bekerja, gambar dan file dari perangkat Anda hilang, begitu juga teks satu baris yang lebih dari 150 karakter.
- **Anda menekan Beranda atau tombol kembali di aplikasi.** Lolly bertanya tentang suntingan yang belum disimpan. **Save & leave** menyimpannya dan **Tetap keluar** membuangnya.

::: warning Menutup tab tidak bertanya lebih dulu
Menutup tab, memuat ulang dan tombol Kembali milik browser tidak pernah bertanya. Tekan **Simpan sebagai**, atau **Simpan** di panel ekspor, sebelum Anda meninggalkan alat.
:::

**Jika Anda tidak sengaja memilih Tetap keluar**, buka halaman **Riwayat**, temukan suntingannya di bagian **Perubahan** dan tekan **Buka sebagai salinan**. Riwayat menyimpan suntingan yang dibuang selama 30 hari, hanya di alat yang menyimpan selagi Anda bekerja.

::: details Alat yang menyimpan selagi Anda bekerja
Di aplikasi web, setiap alat yang membuat dokumen menyimpan selagi Anda bekerja, seperti Lolly Design, Lolly Chart, Text dan QR Code. Perubahan pertama Anda menambahkan pekerjaan itu ke **Proyek**.

Yang berikut ini tidak menyimpan selagi Anda bekerja:

- alat yang mengolah file yang Anda bawa, seperti Redact atau Sign. Lolly tidak pernah menyimpan salinan file itu.
- alat yang merekam, seperti Record dan Lolly Screen Capture
- alat tanpa apa pun untuk diubah, seperti Countdown
- aplikasi desktop dan seluler
- alat apa pun saat Anda bekerja langsung bersama orang lain

Membuka alat itu lagi dari layar beranda memulai karya baru. Buka yang sebelumnya dari **Proyek**.

**3D dan Lolly Darkroom** tidak menyimpan file yang Anda muat ke dalamnya, seperti model 3D atau LUT. Simpan file aslinya, karena alat akan meminta file itu lagi.

**Saat Sync aktif**, pekerjaan itu masuk ke perangkat Anda yang lain. Versi sebelumnya tetap di perangkat tempat versi itu dibuat.

**Di dua tab**, simpanan terakhir yang dipertahankan. Pekerjaan lainnya ada di bagian **Draf terlindungi** di Riwayat, dengan **Buka draf sebagai salinan**.
:::

::: details Kapan Anda perlu menyimpan sendiri
Catatan di samping kontrol penyuntingan menunjukkan apa yang perlu disimpan.

- **Alat yang mengolah file Anda:** simpan pengaturan Anda dan simpan file aslinya.
- **Alat perekam, atau utilitas tanpa tombol Simpan:** simpan atau unduh hasilnya sebelum Anda keluar.
- **Kolaborasi pribadi yang Anda ikuti:** Anda memiliki salinan sementara. Simpan salinan Anda sendiri sebelum sesinya berakhir. Orang yang mengundang Anda menyimpan dokumen dan riwayatnya.
:::

<!--i:eti-download-->
## Menemukan file yang Anda unduh

Lihat daftar unduhan di browser Anda. Lolly tidak diberi tahu di mana browser menaruh filenya.

Jika tidak ada file yang muncul, tekan **Coba lagi unduhan**, di bawah **Unduh**, sebelum Anda meninggalkan alat. Di Chrome, Edge dan browser Chromium lainnya, **Simpan file…** memungkinkan Anda memilih folder.

Lolly juga menyimpan:

- **Salinan file**, di **Aset** di bagian **Unggahan Anda**. Untuk video atau file di atas 50 MB, Lolly bertanya lebih dulu, dan zip tidak disalin. Untuk menghentikan salinannya, matikan **Simpan render saya ke pustaka saya** di **Pengaturan → Preferensi → Render Anda**.
- **Pengaturan 24 unduhan terakhir Anda**, di **Ekspor terbaru** di **Proyek**. Gambar dan file dari perangkat Anda tidak disertakan.

::: details Di aplikasi desktop dan seluler

- **Desktop:** file masuk ke folder **Lolly** di dalam folder **Downloads** Anda. Tekan **Tampilkan di folder** di bawah **Unduh**, atau pilih **Open Exports Folder** di menu **Window** atau **Exports**. File kedua dengan nama yang sama disimpan sebagai “name (1)”.
- **iPhone dan iPad:** gambar dan video masuk ke **Foto**. Setiap file juga ada di aplikasi **File**, di folder **Lolly**. Lolly dapat menambahkan ke Foto tetapi tidak dapat membaca pustaka Anda. Untuk file lain, atau tanpa izin, lembar berbagi terbuka. Untuk mengubah izinnya, buka **Pengaturan → Apps → Lolly → Foto** di perangkat Anda.
- **Android:** menu berbagi terbuka. Pilih tujuan filenya.

Di iPhone, iPad dan Android, file baru menggantikan file sebelumnya yang bernama sama.
:::

<!--i:eti-history-->
## Kembali ke versi sebelumnya

Di [alat yang menyimpan selagi Anda bekerja](#which-tools-save-as-you-work):

1. Tekan **Riwayat**, tombol jam di samping **Urungkan** dan **Ulangi**. Di ponsel, tekan **•••** lebih dulu.
2. Temukan versinya menurut tanggal dan waktu.
3. Tekan **Buka sebagai salinan**. Salinannya ada di **Proyek**, dan pekerjaan yang sedang Anda buka tetap sama.

Untuk menyimpan sebuah versi, tekan **Name version**, ketik namanya dan tekan **Keep milestone**.

Di alat apa pun, **Urungkan** mundur melewati 100 perubahan terakhir Anda sampai Anda meninggalkan alat atau memuat ulang halaman. Saat Sync aktif, [**Pulihkan salinan sebelumnya**](/info/sync.html#how-sync-keeps-your-work-safe) mengembalikan semua yang ada di perangkat ke hari sebelumnya.

::: details Panel Riwayat dan halaman Riwayat
**Panel.** Di Lolly Design, **Riwayat** ada di bilah atas. Di alat tanpa **Urungkan**, tombolnya ada di samping **Beranda**.

- Baris **Checkpoint otomatis** diambil selagi Anda bekerja. Baris **Versi tersimpan** adalah saat Anda menyimpan.
- **Draf terlindungi** memuat suntingan terbaru Anda di antara checkpoint.
- **Lolly Compare** dan **Periksa aset** membantu Anda memilih versi.
- **Semua riwayat di perangkat ini** menampilkan setiap karya.

**Halaman.** Di aplikasi web, tekan tombol jam di kanan atas layar beranda, atau buka `#/history`.

- **Terbaru** memuat karya Anda, dengan **Lanjutkan**.
- **Perubahan** memuat checkpoint, unduhan dan hasil Convert. Sebuah unduhan memiliki **Reopen settings**.
- **Milestones** memuat versi yang diberi nama.

Di aplikasi desktop dan seluler, tombol jam membuka **Karya terbaru Anda**, dengan sesi tersimpan dan ekspor terakhir Anda.

**Berapa lama versi disimpan.** Lolly menyimpan satu checkpoint otomatis per menit untuk satu jam terakhir, satu per jam untuk satu hari terakhir, satu per hari selama 30 hari, lalu satu per minggu. Semua versi yang disimpan dan yang diberi nama tetap ada. Menghapus sebuah karya memindahkan versinya ke **Sampah**.

Saat Riwayat penuh, Lolly lebih dulu menghapus checkpoint otomatis tertua dari karya yang belum Anda buka selama 30 hari. Simpanan tetap dipertahankan sebagai pekerjaan saat ini, dan Riwayat menampilkan catatan jika simpanan itu tidak dapat disimpan sebagai versi.
:::

<!--i:eti-folder-move-->
## Memindahkan pekerjaan Anda ke perangkat lain

| Untuk | Gunakan |
|---|---|
| Menjaga perangkat Anda tetap sama | [Sync](/info/sync.html) |
| Memindahkan semuanya sekali | **Ekspor data saya**, di bawah |
| Mengirim satu desain atau proyek | [File .lolly](/info/using.html#the-lolly-file) |

1. Di perangkat lama, buka **Pengaturan → Preferensi → Penyimpanan** dan tekan **Ekspor data saya** di bagian **Pindah ke perangkat lain**. Anda mendapat satu file `.zip`.
2. Salin file itu ke perangkat baru.
3. Di perangkat baru, tekan **Impor data…** di tempat yang sama, pilih filenya dan tekan **Impor**.

Mengimpor tidak menghapus apa pun. Jika kedua perangkat memiliki item yang sama, simpanan yang lebih baru dipertahankan. Detail Anda di perangkat baru tetap ada, dan yang kosong akan diisi.

::: details Isi file cadangan

- **Di dalam file:** profil Anda, folder, Sampah, templat dan favorit; sesi tersimpan; gambar, font dan logo yang diunggah; salinan unduhan Anda; sistem desain; preferensi; hasil Convert; serta riwayat versi dari aplikasi web.
- **Tidak ada di file:** data masuk, kunci, frasa sandi Sync, daftar unduhan terbaru, unduhan offline dan model AI.
- **Riwayat versi** hanya ada di file ini, tidak di Sync atau file `.lolly`. Jika riwayatnya terlalu besar, checkpoint otomatis tertua tidak disertakan, dan ekspor menunjukkan jumlahnya.
- **Salinan Sync** juga terbuka dengan **Impor data…**. Salinan terenkripsi memerlukan frasa sandi Anda.
- **Export my data & render everything** menambahkan zip kedua, dengan setiap sesi tersimpan sebagai file jadi.
- **Aplikasi terminal** memiliki format cadangan sendiri, yang tidak dapat dibaca aplikasi lain.

[Transfer data](/info/data-transfer.html) memuat format lengkapnya.
:::

<!--i:eti-globe-->
## Jika Anda menghapus data browser

::: warning Menghapus data situs ini menghapus karya Anda
Lolly tidak dapat mengembalikan karya Anda. Tekan **Ekspor data saya** lebih dulu di **Pengaturan → Preferensi → Penyimpanan**, dan simpan filenya di tempat lain.
:::

Anda kehilangan karya tersimpan, gambar, font, sistem desain, riwayat versi dan unduhan offline. Anda masih memiliki file yang sudah diunduh, file **Ekspor data saya**, salinan [Sync](/info/sync.html) dan tautan yang Anda bagikan.

![Penyimpanan di Pengaturan, pada ponsel](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

**Hapus semua data saya**, di bagian bawah Penyimpanan, meminta Anda mengetik sebuah kata dan mematikan Sync. Lalu hal yang sama dihapus dari browser, beserta profil, pengaturan, Sampah, hasil Convert dan model AI Anda.

**Saat ruang menipis**, browser bisa mengosongkan penyimpanan Lolly dengan sendirinya. Untuk meminta browser mempertahankan karya Anda, buka **Pengaturan → Preferensi → Tersedia offline** dan tekan **Lindungi unduhan**. Jika Anda melihat **Protected** di sana, browser sudah menyetujuinya. Jika tidak, simpan ekspor terbaru.

Menghapus data browser web tidak menyentuh aplikasi desktop dan seluler. [Pengaturan](/info/dashboard.html#storage) memuat tombol untuk mengosongkan ruang.

::: details Tempat aplikasi desktop dan seluler menyimpan sesi
Ada satu file untuk setiap sesi tersimpan, di folder `saved-state`:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/`, atau path yang sama di bawah `$XDG_DATA_HOME`
- iPhone, iPad dan Android: penyimpanan milik aplikasi itu sendiri, yang tidak ditampilkan aplikasi File

Gambar sesi ada di `saved-state/previews/`. Gambar yang diunggah dan sistem desain ada di penyimpanan internal aplikasi. Aplikasi terminal dan baris perintah [membaca folder yang sama](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Mengembalikan sesuatu yang Anda hapus

Tekan **Urungkan** di pesan yang muncul setelah penghapusan. Setelah itu, dalam 30 hari:

1. Buka **Sampah** di **Proyek**, di **Aset → Unggahan Anda** atau di **Pengaturan → Preferensi → Penyimpanan**.
2. Tekan **Pulihkan** di samping itemnya. Item itu kembali ke foldernya.

Sesi tersimpan, folder, unggahan dan font masuk ke Sampah, dan riwayat versi sebuah sesi tetap ada di sana. **Hapus permanen** dan **Kosongkan Sampah** menghapus item untuk selamanya.

::: warning Sebagian penghapusan langsung berlaku
Sistem desain, logo atau foto profil Anda tidak masuk ke Sampah. Baris perintah dan aplikasi terminal juga langsung menghapus.
:::

File **Ekspor data saya**, atau **Pulihkan salinan sebelumnya** di Sync, dapat mengembalikan apa yang tidak ada di Sampah.
