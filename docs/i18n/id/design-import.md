# Impor desain

Buka file dari Figma, Penpot, Illustrator, InDesign, Photoshop atau Affinity di Lolly Design, lalu sunting teks, bentuk dan gambarnya. File dibaca di perangkat Anda dan tidak ada yang diunggah.

::: steps
- <!--i:eti-lolly--> **Buka pengimpor** Di [Lolly Design](/#/tool/design), buka **menu Lolly** dan pilih **Impor desain**.
- <!--i:eti-layers--> **Pilih caranya** Di bagian **Impor sebagai**, ganti papan, tambahkan artboard atau buat video.
- <!--i:eti-upload--> **Pilih filenya** Setiap layer menjadi kotak yang bisa Anda sunting.
- <!--i:eti-eye--> **Bandingkan** Periksa font dan warnanya terhadap aslinya.
:::

![Lolly Design dengan poster di kanvas dan menu Lolly di bagian atas bilah alat](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Pilih cara file dimasukkan

| Impor sebagai | Yang Anda dapatkan |
|---|---|
| **Ganti papan** | Satu halaman, seukuran filenya. Untuk PDF atau presentasi yang panjang, Anda ditanya halaman mana. |
| **Sebagai artboard** | Setiap halaman atau slide menjadi artboard |
| **Sebagai scene berwaktu** | Setiap halaman menjadi scene di linimasa |

<!--i:eti-image-upload-->
## Yang ikut masuk dari setiap aplikasi

| Aplikasi | File | Yang ikut masuk |
|---|---|---|
| **Figma** | `.fig`, dari *File → Save local copy* | Layer yang dapat disunting, tanpa akun atau plugin Figma |
| **Penpot** | `.penpot` atau `.zip` | Papan, layer, halaman dan grup. File `.penpot` juga mempertahankan [tata letaknya](#penpot-layouts-kept-or-fixed). |
| **Illustrator** | `.ai` yang disimpan sebagai *PDF-compatible*, atau `.pdf` | Karya vektor, teks dan gambar |
| **InDesign** | `.idml`, atau `.indd` dan `.indt` sebagai [pratinjau](#indesign-files) | Setiap spread beserta marginnya |
| **Photoshop** | `.psd` atau `.psb` | Teks, bentuk dan jalur. [Layer lainnya](#photoshop-files) menjadi gambar. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` atau `.aftemplate` | [Artboard, bentuk, teks dan gambar](#affinity-files) |
| **PowerPoint** | `.pptx` | Satu slide atau semuanya. [Rebrand presentasi](/info/rebrand.html) juga mengubah tampilannya. |
| **AutoCAD dan aplikasi CAD** | `.dxf` | [Garis, kurva dan teks](#dxf-drawings-and-floor-plans), dalam grup |
| **Aplikasi desain lain** | `.svg` | Bentuk, teks dan gambar. Di Figma, hapus centang *Outline text* sebelum mengekspor. |

::: details File Premiere, Final Cut dan Bannerbear
- **Premiere** dan Final Cut Pro 7: file `.xml`, atau ZIP Lolly berisi XML dan media. [Pertukaran XML Premiere](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO dan Final Cut Pro X**: file `.edl`, `.otio` atau `.fcpxml` (1.8 hingga 1.11). [Pertukaran EDL, OpenTimelineIO dan FCPXML](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: templat gambar V5 sebagai `.json`. [Templat Bannerbear](#bannerbear-templates)

Untuk file linimasa, pilih **Ganti papan**. Klipnya terbuka di linimasa dan laporan impor mencantumkan apa yang tidak diterapkan. [Format](/info/formats.html#bringing-files-in) memuat semua file lain yang dapat dibuka Lolly.
:::

Belum punya file? Buka salah satu desain ini.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## Apa yang terjadi pada layer

- **Teks** tetap teks, dengan ukuran, ketebalan, perataan dan warnanya.
- **Persegi panjang, lingkaran dan pil** tetap berupa bentuk, dengan isian, opasitas dan rotasinya.
- **Gambar** masuk ke **Gambar saya** di perangkat Anda.
- **Karya kompleks** dengan gradien atau paduan warna menjadi gambar yang mempertahankan tampilannya.

Bandingkan hasilnya dengan aslinya sebelum Anda membagikannya. Teks yang terpotong, font yang hilang dan warna CMYK bisa terlihat berbeda.

<!--i:eti-palette-->
## Font dan warna di sistem desain Anda

Font yang tidak Anda miliki diganti dengan font dari sistem desain Anda. Sebuah pemberitahuan mencantumkan setiap penggantian dan memiliki tombol **Tambah font merek**. Untuk mempertahankan font perusahaan Anda, tambahkan font itu di ruang **Type** pada [Lolly Design System Setup](/info/brand-studio.html) sebelum mengimpor. Warna hasil impor tetap seperti aslinya sampai Anda memilih warna lain dari palet Anda.

<!--i:eti-info-->
## Catatan untuk setiap aplikasi

::: details Tata letak Penpot: dipertahankan atau tetap
File `.penpot` mempertahankan tata letak flex dan grid, grup bertingkat, halaman bernama, opasitas dan mode paduan. [Tata letak di Lolly Design](/info/design-layout.html) menjelaskan kontrolnya. Grup dengan masker, bayangan atau blur menjadi gambar jika tampilannya bisa dipertahankan, dan kombinasi yang tidak didukung menampilkan kesalahan.

Ekspor ZIP lama dari Penpot menyimpan setiap halaman sebagai SVG, sehingga setiap layer memiliki posisi tetap. Pesan setelah impor menyebutkan jumlah tata letak yang menjadi tetap. Satu papan yang diekspor sebagai SVG diimpor dengan cara yang sama, tanpa pesan.
:::

::: details File InDesign
**Impor `.indd` dan `.indt` masih berupa pratinjau.** Jarak, gaya dan efek bisa berbeda dari InDesign, dan laporan impor mencantumkan peringatannya. Jika hasilnya penting, ekspor file `.idml` dari InDesign (*File → Export → InDesign Markup*) dan impor file itu.

Lolly mengonversi file di perangkat Anda, tanpa InDesign. File dari InDesign 2.0 dan yang lebih baru dapat dibuka, hingga 100 MB di aplikasi dan 128 MB di terminal. Anda bisa membatalkan konversinya.

- **Dipertahankan:** gaya paragraf dan karakter, item halaman master, tabel, daftar, isian, stroke, sudut membulat, opasitas dan mode paduan.
- **Didekati:** teks rata kiri-kanan menjadi rata kiri. Bingkai dengan beberapa ukuran atau font memakai yang paling umum. Gradien memakai warna pertamanya. Teks yang mengalir melewati beberapa bingkai seluruhnya berada di bingkai pertama. Sel gabungan kehilangan garis batas dalamnya, dan bentuk sudut selain bulat digambar membulat.
- **Tidak disertakan:** spasi sebelum dan sesudah paragraf, indentasi, huruf besar semua, small caps, superskrip, subskrip, skala horizontal, kemiringan, pelilitan teks, bayangan, efek lain, perataan vertikal dalam bingkai, gaya tabel dan objek yang tertambat di teks. Laporannya menghitung masing-masing.
- **Foto hilang:** pilih namanya di Navigator, pilih **Atur gambar** di Inspektor dan unggah file aslinya.

Di terminal, `lolly adobe indd document.indd --output=document.idml` mengonversi file dan `lolly adobe idml document.indd` mencantumkan setiap spread. Konverternya ditulis berdasarkan file contoh. [Sumber dan catatan](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details File Photoshop
Lolly membuka dokumen RGB, skala abu-abu, CMYK dan Lab 8, 16 dan 32 bit, dan menampilkannya dalam 8 bit. Teks, efek dan smart object yang tidak dapat dibaca Lolly menjadi gambar atau pendekatan. Kecocokannya dengan Photoshop belum diverifikasi, jadi bandingkan hasilnya.

Di terminal, Anda bisa memeriksa file, menyimpan salinan yang tidak diubah, atau membuat dokumen Lolly Design:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

Perintah terakhir menulis setiap layer gambar sebagai PNG di `media`, sehingga `lolly package design.json --asset-dir=media` dapat membuat file `.lolly`. [Lolly Darkroom](/info/darkroom.html) juga membuka layer Photoshop dan GIMP untuk olah warna.
:::

::: details File Affinity
File dari Affinity 1, 2 dan 3 terbuka di perangkat Anda, tanpa Affinity.

- **Dipertahankan:** artboard (atau halaman), grup beserta namanya, opasitas, mode paduan yang umum, persegi panjang, kurva dengan titik yang dapat disunting, isian solid dan gradien, stroke, bayangan jatuh, gaya teks, tabel dan gambar.
- **Tidak disertakan atau didekati:** bevel, blur, glow dan efek lain, penyesuaian, filter langsung, masker, halaman master, stroke di dalam atau di luar kurva dan profil warna gambar CMYK. Laporan impor mencantumkan masing-masing beserta jumlahnya.
- **Teks** ditata ulang, jadi pemenggalan baris bisa bergeser. Font yang hilang diganti dengan yang paling mirip.

Affinity tidak menerbitkan format filenya. Pembacanya ditulis dengan bantuan AI berdasarkan deskripsi publik dan belum diperiksa di Affinity. Jika layernya tidak dapat dibaca, file terbuka sebagai satu gambar dengan catatan. Jika hasilnya penting, ekspor SVG atau PDF dari Affinity.

Ukuran file maksimal 96 MB, dengan 32 juta piksel setelah didekode. Pustaka aset, kuas dan gaya tidak dapat dibuka. Di terminal, `lolly affinity file.afdesign` mencetak detailnya, `--preview=preview.png` menulis pratinjau dan `--output=design.json` menulis layernya. [Sumber dan asal-usul](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details Gambar DXF dan denah
File ASCII dan biner yang disimpan oleh AutoCAD R12 hingga 2018 dapat dibuka. Setiap layer DXF menjadi grup, dan setiap potong teks menjadi kotak teks. Gambarnya diskalakan hingga sisi panjangnya sekitar 2.400 piksel. Laporan impor memberi skala sebenarnya dalam bentuk “one pixel is N mm”. File tanpa satuan dibaca dalam milimeter.

- **Tidak disertakan, tetapi dihitung dalam laporan:** referensi eksternal (XREF), tata letak paper space, viewport, layer yang nonaktif atau dibekukan, arsiran, bidang solid, garis penunjuk dan gambar. Buka referensi eksternal sebagai file tersendiri.
- **Font:** Lolly tidak dapat menggambar font SHX, jadi teks itu memakai font default.
- **Batas:** 32 MB, 2 juta kode grup, 250.000 entitas, 10.000 blok dan 2.000 layer Lolly Design. Blok diuraikan hingga delapan tingkat.

Di terminal, `lolly dxf plan.dxf` mencetak laporannya. `--output=plan.svg` menulis pratinjau, `--output=plan.json` menulis kotaknya dan `--layers=WALLS,DOORS` hanya mempertahankan layer itu.
:::

::: details Templat Bannerbear
Unduh JSON templat V5, atau biarkan [`lw render-api inventory`](/info/work-move-from-render-api.html) menyimpan salinan setiap templat. Buka filenya di sini, atau jalankan `lolly import template.json`.

- **Dipertahankan:** teks, persegi panjang, lingkaran dan bingkai gambar, dengan posisi, ukuran, rotasi dan opasitas. Nama layer menjadi id, sehingga permintaan lama dapat memakai nama yang sama.
- **Didekati:** bentuk SVG menjadi kotak polos, siap diisi karyanya.
- **Dicantumkan tetapi tidak disertakan:** gambar dan font dicantumkan tanpa diunduh. Kode QR, kode batang, penilaian bintang, Lottie, gelombang audio, latar animasi, grup, layer tersembunyi dan layer tanpa kotak tetap tidak disertakan.

Impor ini dibuat berdasarkan dokumentasi publik Bannerbear dan belum dijalankan dengan akun sungguhan. Bandingkan hasilnya dengan pratinjau templat. Bannerbear V2 dan Placid hanya memberikan nama kolom dan pratinjau, jadi bangun ulang templat itu secara manual.
:::

<!--i:eti-film-->
## Jadikan video

Pilih **Sebagai scene berwaktu**, atau lepas filenya di galeri dan pilih **Buat video dari bingkainya**. Setiap bingkai, papan atau halaman menjadi klip secara berurutan. Pangkas klipnya, tambahkan musik atau sulih suara, lalu ekspor MP4, WebM, GIF atau APNG. [Editor sekuens](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Langkah selanjutnya

- [Bagikan desain dengan aturan](/info/create-a-tool.html): biarkan orang lain mengganti kata dan gambarnya.
- [Choreograph](/info/animating.html#choreograph-one-click-a-whole-motion-arc): animasikan layer dari halaman yang diimpor.
- [Buat banyak versi](/info/batch.html#make-many-versions-of-one-design): satu file jadi untuk setiap baris spreadsheet.
- [Ekspor file](/info/exporting.html#word-opendocument-and-indesign): cetak, web dan IDML InDesign.
- [Token desain](/info/design-tokens.html): bawa warna Anda dari Penpot atau Tokens Studio.

<!--i:eti-shield-check-->
## Batasan dan keamanan

- Ukuran file maksimal 100 MB, dan dokumen Lolly Design maksimal 20.000 layer dan 256 halaman.
- Karya SVG dibatasi 2.000 elemen. Lolly menampilkan peringatan dan meninggalkan sisanya.
- Lolly menghapus skrip, event handler dan foreign object dari setiap SVG, sehingga tidak ada kode dalam file yang berjalan.
