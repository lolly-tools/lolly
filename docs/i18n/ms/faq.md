# Soalan & jawapan

Soalan lazim, dirender sebagai akordion di `/info/start/faq.html`.

**Cara menyelenggara:** setiap tajuk `##` di bawah ialah soalan. Segala-galanya di bawah tajuk itu,
sehingga `##` seterusnya, ialah jawapan. Jawapan menggunakan markdown ringan tapak:
pisahkan perenggan dengan baris kosong. Tambah, alih keluar atau susun semula soalan di sini dan
jalankan semula `pnpm run build:info` (atau `pnpm run dev:web`).
Binaan mengabaikan segala-galanya di atas `##` pertama (tajuk ini dan nota ini).

Susunannya mengikut keperluan pengguna baharu: syarat tersembunyi dahulu, kemudian fail anda, kemudian mendapatkan
dan menjalankan Lolly, kemudian organisasi, kemudian cara ia dibuat. Sauh setiap soalan
dibina daripada soalan bahasa Inggeris pada kedudukan yang sama, jadi terjemahan mengekalkan
susunan bahasa Inggeris.

## Mengapa ia percuma? Apa syarat tersembunyinya?

**Kami membina Lolly untuk diri sendiri.** SUSE memerlukan beribu-ribu fail yang mematuhi jenama, dibuat tanpa menyerahkan apa-apa kepada perkhidmatan luar. Jadi kami membina alat yang melakukan semuanya pada peranti, dan mengeluarkannya sebagai sumber terbuka, seperti segala-galanya yang kami buat. Kami terus menyelenggaranya kerana kami menggunakannya setiap hari. **Tiada kewajipan:** semua di sini berfungsi dengan atau tanpa kami.

Setiap versi yang dikeluarkan mengekalkan lesen sumber terbukanya, jadi tiada sesiapa boleh menarik balik salinan yang sudah anda gunakan.

## Berapa banyak yang SUSE rahsiakan? (atau bila ia akan ditarik balik)

Enjin, aplikasi, skema dan alat umum adalah sumber terbuka. SUSE mengekalkan cap dagangannya, alat berjenamanya dan kerja yang menghubungkan Lolly dengan sistem IT SUSE sendiri sebagai persendirian.

Apabila sebuah syarikat lain menutup sumber Linux perusahaannya pada tahun 2023, SUSE bersama-sama mengasaskan [OpenELA](https://openela.org) supaya kod itu kekal terbuka.

## Mengapa namanya "Lolly Tools"?

Di Australia, New Zealand dan Britain, lolly ialah gula-gula. Sesuatu alat menunggu sehingga anda mengambilnya, dan Lolly tidak berjalan atau memerhatikan anda di antara penggunaan.

## Mengapa semuanya hijau?

lolly.tools dibuka dalam [Lolly Demo](/info/lolly-demo.html), sistem reka bentuk contoh dengan hijau sebagai warna utamanya. Pilih [skema warna](/info/colourways.html) lain, atau tukar kepada sistem reka bentuk anda sendiri dalam [Tetapan → Sistem reka bentuk](/#/settings?focus=design-systems-section).

## Bolehkah saya menggunakan jenama sendiri?

Ya. **Lolly Design System Setup** (`#/start`) membina sistem reka bentuk daripada satu warna, fail token reka bentuk atau reka bentuk siap. Setiap alat kemudian menggunakan sistem reka bentuk itu. [Masukkan jenama anda](/info/quickstart.html#put-your-brand-in) menunjukkan langkah-langkahnya.

Sistem reka bentuk daripada organisasi anda mempunyai mangga dan hanya boleh dibaca. Buat salinan yang boleh disunting untuk mengubahnya.

## Di manakah hasil yang saya buat semalam?

- **Anda menekan Simpan atau Simpan sebagai:** buka **Projek** pada skrin utama, dalam pelayar atau aplikasi yang sama.
- **Anda hanya menekan Muat turun:** cari dalam folder muat turun anda, kemudian dalam **Aset**.

[Cari dan pulihkan kerja anda](/info/find-your-work.html) merangkumi setiap keadaan.

## Saya menutup tab. Adakah kerja saya hilang?

Kerja yang disimpan berada dalam **Projek**. Sesetengah alat [menyimpan semasa anda bekerja](/info/find-your-work.html#which-tools-save-as-you-work), dan kerjanya yang belum disimpan juga berada dalam **Projek**. Dalam alat lain, kerja yang belum disimpan hilang apabila anda menutup tab, jadi tekan **Simpan sebagai** dahulu.

## Bagaimana saya menukar bahasa?

Buka menu di bucu atas skrin utama dan pilih **Bahasa**. Lolly mempunyai 27 bahasa. Panduan ini mempunyai butang bahasanya sendiri di sebelah kotak carian.

## Bagaimana saya membuang latar belakang foto?

Tambah foto ke **Aset**, buka foto itu dan pilih **Buang latar belakang…**. Lolly menyimpan salinan yang telah dipotong, dan foto itu kekal pada peranti anda. Untuk latar yang rata, pilih **Kekunci warna**. Kaedah itu tidak memerlukan muat turun.

## Bolehkah saya berkongsi kerja sebagai fail dan bukannya pautan?

Ya. Pilih fail **.lolly** dalam dialog Kongsi apabila karya itu mengandungi foto anda sendiri atau banyak teks. Satu fail memuatkan reka bentuk, imejnya dan, jika anda memilihnya, alat itu.

Nama anda disertakan hanya jika profil anda membenarkannya. Karya seni berlesen tidak disertakan melainkan anda sendiri yang menyertakannya. [Berkongsi kerja anda](/info/using.html#sharing-your-work) menerangkan setiap pilihan.

## Apakah fungsi butiran profil saya?

Butiran itu mengisi alat yang memintanya, seperti nama pada lencana. Butiran kekal pada peranti anda dan tidak dimasukkan ke dalam fail anda melainkan anda menghidupkan pilihan itu. [Privasi](/info/privacy.html) menyenaraikan apa yang dihantar oleh Sync dan Lolly Work.

## Bagaimana saya mendapatkan apl mudah alih atau desktop?

[Lolly pada peranti anda](/info/install.html) mempunyai panduan dan muat turun untuk setiap telefon, tablet dan komputer.

Organisasi anda juga boleh membina salinan aplikasinya sendiri: lihat [Panduan Binaan](/info/build-guide.html).

## Lolly menyatakan ia memerlukan WebGPU. Apa yang boleh saya lakukan?

Lolly melukis dengan WebGPU, ciri grafik pada pelayar semasa. Cuba yang berikut mengikut turutan:

1. Kemas kini pelayar anda.
2. Hidupkan pecutan grafik atau perkakasan dalam tetapan pelayar, kemudian mulakan semula pelayar.
3. Gunakan [pelayar yang telah diuji](/info/supported-environments.html).
4. Pada Mac, iPhone atau iPad, [pasang aplikasi](/info/install.html).

## Bolehkah Lolly menyunting dan merender fail Figma, Penpot, Illustrator atau InDesign saya?

Ya. Dalam **Lolly Design**, pilih **Import reka bentuk** dan pilih failnya: Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** atau **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, dokumen Affinity atau **mana-mana SVG**. Anda tidak memerlukan akaun, pemalam atau lesen aplikasi reka bentuk.

Teks kekal boleh disunting dan imej masuk ke pustaka anda. [Import reka bentuk](/info/design-import.html) menyenaraikan apa yang dibawa masuk daripada setiap aplikasi.

## Bolehkah dua orang bekerja pada reka bentuk yang sama tanpa internet?

Ya, pada rangkaian yang sama, termasuk hotspot telefon. Seorang berkongsi jemputan sebagai pautan, kod QR atau kod pendek, dan seorang lagi menerimanya. Untuk orang pada rangkaian yang berbeza, gunakan Lolly Work. Lihat [Bekerja bersama](/info/collaborate.html).

## Bagaimana saya menghidupkan atau mematikan sesuatu ciri?

Buka [Tetapan → Pilihan tambahan](/#/settings?focus=feature-flags-section) dan gunakan suisnya. Organisasi anda boleh menetapkan sebahagiannya untuk anda, dan yang itu dilabelkan.

## Apa yang membezakan utiliti daripada alat?

Alat membuat sesuatu yang baharu. Utiliti melakukan satu kerja pada fail yang sudah anda ada, seperti memampatkan PDF, menukar format foto atau membuang data tersembunyi. Fail anda kekal pada peranti anda, jadi kontrak atau foto keluarga tidak pergi ke laman web yang tidak anda kenali. [Lihat utiliti](/info/utilities.html).

![Tab Utiliti, dengan kad untuk Lolly Compare, Lolly Convert, Prepare for sharing dan Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## Bolehkah organisasi kami menggunakan SSO, projek bersama dan kelulusan?

Ya, dengan **Lolly Work**, pelayan sumber terbuka yang dijalankan oleh organisasi anda. Lolly Work menambah log masuk tunggal, projek dan aset kongsi, kelulusan dan rekod audit.

Jika organisasi anda sudah mempunyai Lolly Work, baca [Gunakan Lolly di organisasi anda](/info/organisation.html). Untuk menyediakan pelayan, mulakan dengan [Deployment Lolly Work](/info/work-deployment.html).

## Apakah halangan yang boleh dijangka apabila mula menggunakan Lolly?

Mengubah cara kerja pasukan mengambil masa lebih lama daripada pemasangan. Seseorang perlu menyediakan sistem reka bentuk dan templat yang pertama. Mulakan dengan satu karya yang kerap dibuat oleh pasukan anda, dan bandingkan versi lama dengan yang baharu.

[Penggunaan dan tadbir urus](/info/adoption-governance.html) merangkumi peranan, projek rintis dan perkara yang perlu diukur.

## Adakah Lolly dibina melalui "vibe coding"?

Manusia dan model AI membina Lolly bersama-sama. Seorang manusia mencipta seni binanya, menyemak kodnya dan mengarah seninya. Beberapa model daripada syarikat yang berbeza membantu dengan kod, penyelidikan dan, di banyak tempat, kandungannya.

Nasihat keselamatan bertahap tinggi atau kritikal dalam kebergantungan Lolly menghalang keluaran. Pengecualian memerlukan kelulusan dan alasan bertulis. [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) menyenaraikan pengecualian semasa dan menerangkan cara melaporkan kelemahan.

Proses binaan juga menolak ayat yang berbunyi seperti buatan mesin dalam ulasan kod, aplikasi dan dokumentasi ini, supaya teksnya kekal ringkas. Satu kesan sampingan ialah alat pengesan mungkin lebih sukar mengetahui teks mana yang ditulis oleh model. Itu bukan tujuan kami.

**Pendedahan AI generatif:**

- **Kod ditulis LLM:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (senarai ini mungkin bertambah)
- **Penemuan LLM:** Gemini 3.1, Fable, Codex Astra
- **Dokumentasi:** Sonnet 5
- **Pustaka sumber terbuka:** Pengarang masing-masing, dinyatakan dalam SBOM, komen dan pengepala fail

Senarai ini tidak termasuk model yang disertakan terus dalam Lolly.

**Sumbangan manusia:**
- **Penjanaan idea, semakan dan maklum balas:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, Penpot Community, Tim Hildred (senarai tidak menyeluruh)
- **Seni bina, arahan seni & pembersih kandungan bermutu rendah:** Andy Fitzsimon

## Ke mana perginya alat berjenama SUSE?

Semuanya berada dalam repositori persendirian, kerana mengandungi cap dagangan SUSE. Salinan awam Lolly mempunyai alat umum dan sistem reka bentuk kosong untuk anda isi.

## Apakah perisa logo Lolly itu?

Limau, pudina atau epal, bergantung pada siapa yang anda tanya.

## Apakah yang Lolly maksudkan dengan kedaulatan kandungan?

Anda mengawal cara kandungan anda dibuat, disimpan dan dipindahkan, serta sistem yang dilaluinya. [Kedaulatan kandungan](/info/content-sovereignty.html) menerangkan setiap kawalan dan hadnya.

## Bolehkah kami mengekalkan DAM sedia ada?

Ya. DAM yang disokong boleh kekal sebagai sumber rekod rasmi sementara Lolly Work menghubungkan aset terpilih kepada alat Lolly. Akses sumber, suntingan yang dibenarkan, hak penggunaan dan kelulusan output siap ialah keputusan yang berasingan. [Gunakan Lolly dengan DAM sedia ada anda](/info/use-with-dam.html) menerangkan aturan ini, dan [Pengalaman SUSE dengan Brandfolder](/info/suse-brandfolder.html) merekodkan penggunaan yang berjaya semasa penerimagunaan.
