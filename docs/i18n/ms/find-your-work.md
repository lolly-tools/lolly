# Cari dan pulihkan kerja anda

Lolly menyimpan kerja anda dalam pelayar atau aplikasi yang anda gunakan. Cari situasi anda dalam jadual ini:

| Apa yang anda buat | Tempat mencari |
|---|---|
| Menekan **Simpan sebagai** atau **Simpan** | [**Projek**](#find-something-you-saved) |
| Menekan **Muat turun** | [Folder muat turun](#find-a-file-you-downloaded) anda, dan **Aset** |
| Tidak menyimpan, dalam [alat yang menyimpan semasa anda bekerja](#which-tools-save-as-you-work) | **Projek** dan [**Sejarah**](#go-back-to-an-earlier-version) |
| Tidak menyimpan, dalam alat lain | Tab tempat anda bekerja, sehingga anda menutupnya |
| Memadamnya dalam aplikasi | [**Tong Sampah**](#get-back-something-you-deleted), selama 30 hari |

::: figure find-your-work-places
Tempat Lolly menyimpan kerja anda
:::

Apabila [Sync](/info/sync.html) dihidupkan, peranti anda yang lain juga mempunyai kerja anda.

::: details Cari kerja kongsi dalam Lolly Work (pilihan)
Log masuk ke Lolly organisasi anda dan lihat dalam **Projek → Projek pasukan**. Anda melihat sesi yang boleh anda akses, pada mana-mana peranti. Log masuk tidak mengembalikan kerja peribadi anda.

Dalam [kolaborasi Work](/info/collaborate.html#collabs-through-lolly-work-optional), tunggu sehingga **Saved to work** muncul sebelum anda keluar. Jika projek kongsi tiada, pastikan anda berada dalam ruang kerja yang betul, kemudian tanya pengendalinya tentang akses. Mengosongkan data pelayar tidak membuang salinan pada pelayan organisasi.
:::

<!--i:eti-search-->
## Cari sesuatu yang anda simpan

1. Tekan **Laman utama** di kiri atas alat.
2. Buka tab **Projek**, iaitu ikon folder pada telefon.
3. Buka folder projek itu, atau taip dalam bar carian di bahagian bawah skrin.

Setiap item memakai nama fail yang anda taip, atau nama alatnya jika anda tidak menaip apa-apa. Membuka item mengembalikan setiap tetapan.

Jika anda tidak menemui sesuatu item:

- Lihat dalam [Tong Sampah](#get-back-something-you-deleted).
- Carian dalam folder meliputi folder itu dan subfoldernya. Pilih **Search all projects** untuk mencari di tempat lain.
- Pelayar lain, tetingkap peribadi atau peranti lain bermula kosong. Gunakan [Sync](/info/sync.html) atau [pindahkan kerja anda](#move-your-work-to-another-device).
- Semak akaun dan ruang kerja yang sedang anda buka.

::: details Bekerja dengan Projek

- **Folder.** Letakkan sesi dalam folder, dan folder dalam folder. Seret jubin ke atas folder atau pilih **Pindah ke…**. Mesej yang muncul menawarkan **Buat asal**.
- **Pilihan paparan**, butang gelangsar di kanan atas, mengandungi **Grid**, **Kad** dan **Senarai**. Isih mengikut nama, tarikh ditambah, kali terakhir diubah, saiz atau, dalam folder, alat.
- **Aset baharu** membuka pemilih. Pilih **Templat** untuk bermula daripada templat yang disimpan.
- **Pilih beberapa item** pada desktop: tandakan jubin, seret kotak di sekelilingnya atau Shift-klik. Kemudian pilih **Render pilihan**, **Pindah ke…**, **Folder baharu** atau **Padam**.
- **Sunting bersama** membuka dua hingga lapan sesi bersebelahan. **Sunting sebagai helaian** membuka mana-mana pilihan sebagai baris dalam grid Batch.
- **Render folder** mengeksport setiap sesi dalam folder dan subfoldernya sebagai satu `.zip`.
- **Menu jubin** mengandungi **Kongsi pautan**, **Namakan semula**, **Pendua** dan **Pindah ke…**. Klik kanan jubin, atau tekan **•••** pada telefon. Pautan tidak menyertakan gambar daripada peranti anda. Lihat [Berkongsi kerja anda](/info/using.html#sharing-your-work).
- **Lihat sesi** hanya menunjukkan kerja yang dibuat dengan alat tertentu. Tandakan alat itu dalam galeri dahulu.

![Pilihan paparan dalam Projek](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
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
## Jika anda menutup tab atau meninggalkan alat

- **Anda menutup tab.** Kerja yang belum disimpan hilang, kecuali dalam [alat yang menyimpan semasa anda bekerja](#which-tools-save-as-you-work). Buka kerja itu daripada **Projek**.
- **Anda memuat semula halaman.** Tetapan anda kembali. Dalam alat yang tidak menyimpan semasa anda bekerja, gambar dan fail daripada peranti anda hilang, begitu juga teks sebaris yang melebihi 150 aksara.
- **Anda menekan Laman utama atau butang kembali dalam aplikasi.** Lolly bertanya tentang suntingan yang belum disimpan. **Save & leave** menyimpannya dan **Tinggalkan juga** membuangnya.

::: warning Menutup tab tidak bertanya dahulu
Menutup tab, memuat semula dan butang Kembali pelayar anda sendiri tidak pernah bertanya. Tekan **Simpan sebagai**, atau **Simpan** dalam panel eksport, sebelum anda meninggalkan alat.
:::

**Jika anda tersilap memilih Tinggalkan juga**, buka halaman **Sejarah**, cari suntingan itu di bawah **Perubahan** dan tekan **Buka sebagai salinan**. Sejarah menyimpan suntingan yang dibuang selama 30 hari, hanya dalam alat yang menyimpan semasa anda bekerja.

::: details Alat yang menyimpan semasa anda bekerja
Dalam aplikasi web, setiap alat yang membuat dokumen menyimpan semasa anda bekerja, seperti Lolly Design, Lolly Chart, Text dan QR Code. Perubahan pertama anda menambah kerja itu ke **Projek**.

Yang berikut tidak menyimpan semasa anda bekerja:

- alat yang mengolah fail yang anda bawa, seperti Redact atau Sign. Lolly tidak pernah menyimpan salinan fail itu.
- alat yang merakam, seperti Record dan Lolly Screen Capture
- alat yang tiada apa-apa untuk diubah, seperti Countdown
- aplikasi desktop dan mudah alih
- mana-mana alat semasa anda bekerja secara langsung dengan orang lain

Membuka alat itu sekali lagi daripada skrin utama memulakan ciptaan baharu. Buka ciptaan yang terdahulu daripada **Projek**.

**3D dan Lolly Darkroom** tidak menyimpan fail yang anda muatkan ke dalamnya, seperti model 3D atau LUT. Simpan fail asalnya, kerana alat akan memintanya sekali lagi.

**Apabila Sync dihidupkan**, kerja itu dihantar ke peranti anda yang lain. Versi terdahulunya kekal pada peranti tempat versi itu dibuat.

**Dalam dua tab**, simpanan yang terakhir dikekalkan. Kerja yang satu lagi ada di bawah **Draf dilindungi** dalam Sejarah, dengan **Buka draf sebagai salinan**.
:::

::: details Apabila anda perlu menyimpan sendiri
Nota di sebelah kawalan penyuntingan menunjukkan apa yang perlu disimpan.

- **Alat yang mengolah fail anda:** simpan tetapan anda dan simpan fail asalnya.
- **Alat rakaman, atau utiliti tanpa Simpan:** simpan atau muat turun hasilnya sebelum anda keluar.
- **Kolaborasi peribadi yang anda sertai:** anda mempunyai salinan sementara. Simpan salinan anda sendiri sebelum sesi tamat. Orang yang menjemput anda menyimpan dokumen dan sejarahnya.
:::

<!--i:eti-download-->
## Cari fail yang anda muat turun

Lihat dalam senarai muat turun pelayar anda. Lolly tidak diberitahu di mana pelayar meletakkan fail itu.

Jika tiada fail muncul, tekan **Cuba muat turun semula**, di bawah **Muat turun**, sebelum anda meninggalkan alat. Dalam Chrome, Edge dan pelayar Chromium lain, **Simpan fail…** membolehkan anda memilih folder.

Lolly juga menyimpan:

- **Salinan fail**, dalam **Aset** di bawah **Muat naik anda**. Untuk video atau fail yang melebihi 50 MB, Lolly bertanya dahulu, dan zip tidak disalin. Untuk menghentikan salinan, matikan **Simpan render saya ke perpustakaan saya** dalam **Tetapan → Pilihan → Render anda**.
- **Tetapan 24 muat turun terakhir anda**, di bawah **Eksport terkini** dalam **Projek**. Gambar dan fail daripada peranti anda tidak disertakan.

::: details Dalam aplikasi desktop dan mudah alih

- **Desktop:** fail disimpan ke folder **Lolly** dalam folder **Downloads** anda. Tekan **Tunjukkan dalam folder** di bawah **Muat turun**, atau pilih **Open Exports Folder** dalam menu **Window** atau **Exports**. Fail kedua dengan nama yang sama disimpan sebagai “name (1)”.
- **iPhone dan iPad:** gambar dan video disimpan dalam **Foto**. Setiap fail juga ada dalam aplikasi **Fail**, di bawah **Lolly**. Lolly boleh menambah pada Foto tetapi tidak boleh membaca pustaka anda. Untuk fail lain, atau tanpa kebenaran, helaian kongsi dibuka. Untuk menukar kebenaran, buka **Settings → Apps → Lolly → Photos** pada peranti anda.
- **Android:** menu kongsi dibuka. Pilih tempat fail itu dihantar.

Pada iPhone, iPad dan Android, fail baharu menggantikan fail terdahulu dengan nama yang sama.
:::

<!--i:eti-history-->
## Kembali ke versi terdahulu

Dalam [alat yang menyimpan semasa anda bekerja](#which-tools-save-as-you-work):

1. Tekan **Sejarah**, iaitu butang jam di sebelah **Buat asal** dan **Buat semula**. Pada telefon, tekan **•••** dahulu.
2. Cari versi mengikut tarikh dan masanya.
3. Tekan **Buka sebagai salinan**. Salinan itu ada dalam **Projek**, dan kerja yang sedang anda buka kekal sama.

Untuk mengekalkan sesuatu versi, tekan **Name version**, taip nama dan tekan **Keep milestone**.

Dalam mana-mana alat, **Buat asal** mengundur melalui 100 perubahan terakhir anda sehingga anda meninggalkan alat atau memuat semula. Apabila Sync dihidupkan, [**Pulihkan salinan terdahulu**](/info/sync.html#how-sync-keeps-your-work-safe) mengembalikan semua yang ada pada peranti kepada hari yang lebih awal.

::: details Panel Sejarah dan halaman Sejarah
**Panel.** Dalam Lolly Design, **Sejarah** ada dalam bar atas. Dalam alat tanpa **Buat asal**, butangnya ada di sebelah **Laman utama**.

- Baris **Checkpoint automatik** diambil semasa anda bekerja. Baris **Versi tersimpan** ialah saat anda menyimpan.
- **Draf dilindungi** mengandungi suntingan terkini anda antara checkpoint.
- **Lolly Compare** dan **Semak aset** membantu anda memilih versi.
- **Semua sejarah pada peranti ini** menunjukkan setiap ciptaan.

**Halaman.** Dalam aplikasi web, tekan butang jam di kanan atas skrin utama, atau buka `#/history`.

- **Terkini** mengandungi ciptaan anda, dengan **Sambung**.
- **Perubahan** mengandungi checkpoint, muat turun dan hasil Convert. Muat turun mempunyai **Reopen settings**.
- **Milestones** mengandungi versi bernama.

Dalam aplikasi desktop dan mudah alih, butang jam membuka **Kerja terkini anda**, dengan sesi yang disimpan dan eksport terkini anda.

**Berapa lama versi disimpan.** Lolly menyimpan satu checkpoint automatik setiap minit bagi sejam yang lalu, satu setiap jam bagi sehari yang lalu, satu setiap hari selama 30 hari, kemudian satu setiap minggu. Versi yang disimpan dan yang bernama semuanya kekal. Memadam ciptaan memindahkan versinya ke **Tong Sampah**.

Apabila Sejarah penuh, Lolly mula-mula membuang checkpoint automatik yang paling lama daripada ciptaan yang tidak anda buka selama 30 hari. Simpanan tetap dikekalkan sebagai kerja semasa, dan Sejarah menunjukkan nota jika simpanan itu tidak dapat dikekalkan sebagai versi.
:::

<!--i:eti-folder-move-->
## Pindahkan kerja anda ke peranti lain

| Untuk | Gunakan |
|---|---|
| Memastikan peranti anda sentiasa sama | [Sync](/info/sync.html) |
| Memindahkan semuanya sekali | **Eksport data saya**, di bawah |
| Menghantar satu reka bentuk atau projek | [Fail .lolly](/info/using.html#the-lolly-file) |

1. Pada peranti lama, buka **Tetapan → Pilihan → Storan** dan tekan **Eksport data saya** di bawah **Pindah ke peranti lain**. Anda mendapat satu fail `.zip`.
2. Salin fail itu ke peranti baharu.
3. Pada peranti baharu, tekan **Mengimport data…** di tempat yang sama, pilih fail itu dan tekan **Import**.

Import tidak memadam apa-apa. Jika kedua-dua peranti mempunyai item yang sama, simpanan yang lebih baharu dikekalkan. Butiran anda pada peranti baharu kekal, dan yang kosong diisi.

::: details Kandungan fail sandaran

- **Dalam fail:** profil, folder, Tong Sampah, templat dan kegemaran anda; sesi yang disimpan; imej, fon dan logo yang dimuat naik; salinan muat turun anda; sistem reka bentuk; pilihan; hasil Convert; dan sejarah versi daripada aplikasi web.
- **Tidak dalam fail:** butiran log masuk, kunci, frasa laluan Sync, senarai muat turun terkini, muat turun luar talian dan model AI.
- **Sejarah versi** hanya ada dalam fail ini, bukan dalam Sync atau fail `.lolly`. Jika sejarah terlalu besar, checkpoint automatik yang paling lama ditinggalkan, dan eksport menunjukkan bilangannya.
- **Salinan Sync** juga boleh dibuka dengan **Mengimport data…**. Salinan yang disulitkan memerlukan frasa laluan anda.
- **Export my data & render everything** menambah zip kedua, dengan setiap sesi yang disimpan sebagai fail siap.
- **Aplikasi terminal** mempunyai format sandarannya sendiri, yang tidak dapat dibaca oleh aplikasi lain.

[Pemindahan data](/info/data-transfer.html) mempunyai format penuhnya.
:::

<!--i:eti-globe-->
## Jika anda mengosongkan data pelayar

::: warning Mengosongkan data tapak ini membuang kerja anda
Lolly tidak dapat mengembalikan kerja anda. Tekan **Eksport data saya** dalam **Tetapan → Pilihan → Storan** dahulu, dan simpan fail itu di tempat lain.
:::

Anda kehilangan kerja yang disimpan, gambar, fon, sistem reka bentuk, sejarah versi dan muat turun luar talian. Anda masih mempunyai fail yang dimuat turun, fail **Eksport data saya**, salinan [Sync](/info/sync.html) dan pautan yang anda kongsi.

![Storan dalam Tetapan, pada telefon](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

**Kosongkan semua data saya**, di bahagian bawah Storan, meminta anda menaip satu perkataan dan mematikan Sync. Tindakan ini kemudian membuang perkara yang sama daripada pelayar, berserta profil, tetapan, Tong Sampah, hasil Convert dan model AI anda.

**Apabila ruang tinggal sedikit**, pelayar mungkin mengosongkan storan Lolly dengan sendirinya. Untuk meminta pelayar menyimpan kerja anda, buka **Tetapan → Pilihan → Tersedia luar talian** dan tekan **Lindungi muat turun**. Jika anda melihat **Protected** di situ, pelayar telah bersetuju. Jika tidak, simpan eksport yang terkini.

Mengosongkan pelayar web tidak menyentuh aplikasi desktop dan mudah alih. [Tetapan](/info/dashboard.html#storage) mempunyai butang untuk mengosongkan ruang.

::: details Tempat aplikasi desktop dan mudah alih menyimpan sesi
Ada satu fail bagi setiap sesi yang disimpan, dalam folder `saved-state`:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/`, atau laluan yang sama di bawah `$XDG_DATA_HOME`
- iPhone, iPad dan Android: storan aplikasi itu sendiri, yang tidak ditunjukkan oleh aplikasi Fail

Gambar sesi ada dalam `saved-state/previews/`. Gambar yang dimuat naik dan sistem reka bentuk ada dalam storan dalaman aplikasi. Aplikasi terminal dan baris perintah [membaca folder yang sama](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Dapatkan semula sesuatu yang anda padam

Tekan **Buat asal** dalam mesej yang muncul selepas pemadaman. Selepas itu, dalam masa 30 hari:

1. Buka **Tong Sampah** dalam **Projek**, dalam **Aset → Muat naik anda** atau dalam **Tetapan → Pilihan → Storan**.
2. Tekan **Pulihkan** di sebelah item itu. Item itu kembali ke foldernya.

Sesi yang disimpan, folder, muat naik dan fon masuk ke Tong Sampah, dan sesi mengekalkan sejarah versinya di sana. **Padam selama-lamanya** dan **Kosongkan Tong Sampah** membuang item buat selama-lamanya.

::: warning Sesetengah pemadaman berlaku serta-merta
Sistem reka bentuk, logo atau foto profil anda tidak masuk ke Tong Sampah. Baris perintah dan aplikasi terminal juga memadam serta-merta.
:::

Fail **Eksport data saya**, atau **Pulihkan salinan terdahulu** dalam Sync, boleh mengembalikan apa yang tiada dalam Tong Sampah.
