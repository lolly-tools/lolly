# Import reka bentuk

Buka fail daripada Figma, Penpot, Illustrator, InDesign, Photoshop atau Affinity dalam Lolly Design, dan sunting teks, bentuk dan gambarnya. Fail dibaca pada peranti anda dan tiada apa-apa dimuat naik.

::: steps
- <!--i:eti-lolly--> **Buka pengimport** Dalam [Lolly Design](/#/tool/design), buka **menu Lolly** dan pilih **Import reka bentuk**.
- <!--i:eti-layers--> **Pilih caranya** Di bawah **Import sebagai**, ganti papan, tambah artboard atau buat video.
- <!--i:eti-upload--> **Pilih fail** Setiap lapisan menjadi kotak yang boleh anda sunting.
- <!--i:eti-eye--> **Bandingkan** Semak fon dan warna dengan yang asal.
:::

![Lolly Design dengan poster pada kanvas dan menu Lolly di bahagian atas bar alat](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Pilih cara fail diimport

| Import sebagai | Apa yang anda dapat |
|---|---|
| **Ganti papan** | Satu halaman, pada saiz fail. Untuk PDF atau pembentangan yang panjang, Lolly bertanya halaman yang mana. |
| **Sebagai artboard** | Setiap halaman atau slaid sebagai artboard |
| **Sebagai adegan berjangka masa** | Setiap halaman sebagai adegan pada garis masa |

<!--i:eti-image-upload-->
## Apa yang diimport daripada setiap aplikasi

| Aplikasi | Fail | Apa yang diimport |
|---|---|---|
| **Figma** | `.fig`, daripada *File → Save local copy* | Lapisan yang boleh disunting, tanpa akaun atau pemalam Figma |
| **Penpot** | `.penpot` atau `.zip` | Papan, lapisan, halaman dan kumpulan. Fail `.penpot` juga mengekalkan [susun aturnya](#penpot-layouts-kept-or-fixed). |
| **Illustrator** | `.ai` yang disimpan sebagai *PDF-compatible*, atau `.pdf` | Karya vektor, teks dan gambar |
| **InDesign** | `.idml`, atau `.indd` dan `.indt` sebagai [pratonton](#indesign-files) | Setiap hamparan halaman dengan jidarnya |
| **Photoshop** | `.psd` atau `.psb` | Teks, bentuk dan laluan. [Lapisan lain](#photoshop-files) menjadi gambar. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` atau `.aftemplate` | [Artboard, bentuk, teks dan gambar](#affinity-files) |
| **PowerPoint** | `.pptx` | Satu slaid atau semuanya. [Jenamakan semula pembentangan](/info/rebrand.html) turut mengubah rupanya. |
| **AutoCAD dan aplikasi CAD** | `.dxf` | [Garis, lengkung dan teks](#dxf-drawings-and-floor-plans), dalam kumpulan |
| **Aplikasi reka bentuk lain** | `.svg` | Bentuk, teks dan gambar. Dalam Figma, nyahtanda *Outline text* sebelum anda mengeksport. |

::: details Fail Premiere, Final Cut dan Bannerbear
- **Premiere** dan Final Cut Pro 7: fail `.xml`, atau ZIP XML dan media daripada Lolly. [Pertukaran XML Premiere](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO dan Final Cut Pro X**: fail `.edl`, `.otio` atau `.fcpxml` (1.8 hingga 1.11). [Pertukaran EDL, OpenTimelineIO dan FCPXML](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: templat imej V5 sebagai `.json`. [Templat Bannerbear](#bannerbear-templates)

Untuk fail garis masa, pilih **Ganti papan**. Klip dibuka pada garis masa dan laporan import menyenaraikan apa yang tidak digunakan. [Format](/info/formats.html#bringing-files-in) menyenaraikan semua fail lain yang boleh dibuka oleh Lolly.
:::

Tiada fail di tangan? Buka salah satu reka bentuk ini.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## Apa yang berlaku pada lapisan

- **Teks** kekal sebagai teks, dengan saiz, ketebalan, penjajaran dan warnanya.
- **Segi empat tepat, bulatan dan bentuk pil** kekal sebagai bentuk, dengan isian, kelegapan dan putarannya.
- **Gambar** disimpan dalam **Imej saya** pada peranti anda.
- **Karya kompleks** dengan kecerunan atau adunan menjadi gambar yang mengekalkan rupanya.

Bandingkan hasilnya dengan yang asal sebelum anda berkongsi. Teks yang dipangkas, fon yang tiada dan warna CMYK mungkin kelihatan berbeza.

<!--i:eti-palette-->
## Fon dan warna dalam sistem reka bentuk anda

Fon yang tidak anda miliki diganti dengan fon daripada sistem reka bentuk anda. Notis menyenaraikan setiap pertukaran dan mempunyai butang **Tambah fon jenama**. Untuk mengekalkan fon syarikat anda, tambah fon itu dalam bilik **Taip** pada [Lolly Design System Setup](/info/brand-studio.html) sebelum anda mengimport. Warna yang diimport kekal seperti asal sehingga anda memilih warna lain daripada palet anda.

<!--i:eti-info-->
## Nota untuk setiap aplikasi

::: details Susun atur Penpot: kekal atau tetap
Fail `.penpot` mengekalkan susun atur flex dan grid, kumpulan bersarang, halaman bernama, kelegapan dan mod adunannya. [Susun atur dalam Lolly Design](/info/design-layout.html) menerangkan kawalannya. Kumpulan dengan topeng, bayang atau kabur menjadi gambar apabila rupanya dapat dikekalkan, dan gabungan yang tidak disokong menunjukkan ralat.

Eksport ZIP Penpot yang lebih lama menyimpan setiap halaman sebagai SVG, jadi setiap lapisan mempunyai kedudukan tetap. Mesej selepas import memberikan bilangan susun atur yang menjadi tetap. Satu papan yang dieksport sebagai SVG diimport dengan cara yang sama, tanpa mesej.
:::

::: details Fail InDesign
**Import `.indd` dan `.indt` ialah pratonton.** Jarak, gaya dan kesan mungkin berbeza daripada InDesign, dan laporan import menyenaraikan amarannya. Apabila hasilnya penting, eksport fail `.idml` daripada InDesign (*File → Export → InDesign Markup*) dan import fail itu.

Lolly menukar fail itu pada peranti anda, tanpa InDesign. Fail daripada InDesign 2.0 dan lebih baharu boleh dibuka, sehingga 100 MB dalam aplikasi dan 128 MB dalam terminal. Anda boleh membatalkan penukaran.

- **Dikekalkan:** gaya perenggan dan aksara, item halaman induk, jadual, senarai, isian, strok, bucu bulat, kelegapan dan mod adunan.
- **Dianggarkan:** teks yang dijajarkan penuh menjadi rata kiri. Bingkai dengan beberapa saiz atau fon menggunakan yang paling lazim. Kecerunan menggunakan warna pertamanya. Teks yang mengalir melalui beberapa bingkai semuanya masuk ke bingkai pertama. Sel yang digabungkan kehilangan sempadan dalamnya, dan bentuk bucu selain bulat dilukis bulat.
- **Ditinggalkan:** jarak sebelum dan selepas perenggan, inden, huruf besar semua, huruf besar kecil, superskrip, subskrip, skala mendatar, kecondongan, lilitan teks, bayang, kesan lain, penjajaran menegak dalam bingkai, gaya jadual dan objek yang ditambat dalam teks. Laporan mengira setiap satunya.
- **Foto yang tiada:** pilih namanya dalam Navigator, pilih **Tetapkan imej** dalam Pemeriksa dan muat naik fail asal.

Dalam terminal, `lolly adobe indd document.indd --output=document.idml` menukar fail dan `lolly adobe idml document.indd` menyenaraikan setiap hamparan halaman. Penukar ini ditulis berdasarkan fail contoh. [Sumber dan kaveat](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Fail Photoshop
Lolly membuka dokumen RGB, skala kelabu, CMYK dan Lab 8, 16 dan 32 bit, dan memaparkannya dalam 8 bit. Teks, kesan dan objek pintar yang tidak dapat dibaca oleh Lolly menjadi gambar atau anggaran. Padanan dengan Photoshop belum disahkan, jadi bandingkan hasilnya.

Dalam terminal, periksa fail, simpan salinan yang tidak diubah atau buat dokumen Lolly Design:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

Perintah terakhir menulis setiap lapisan gambar sebagai PNG dalam `media`, supaya `lolly package design.json --asset-dir=media` boleh membuat fail `.lolly`. [Lolly Darkroom](/info/darkroom.html) juga membuka lapisan Photoshop dan GIMP untuk pelarasan warna.
:::

::: details Fail Affinity
Fail daripada Affinity 1, 2 dan 3 dibuka pada peranti anda, tanpa Affinity.

- **Dikekalkan:** artboard (atau halaman), kumpulan dan namanya, kelegapan, mod adunan yang lazim, segi empat tepat, lengkung dengan titik yang boleh disunting, isian padu dan kecerunan, strok, bayang jatuh, gaya teks, jadual dan gambar.
- **Ditinggalkan atau dianggarkan:** serong, kabur, sinar dan kesan lain, pelarasan, penapis langsung, topeng, halaman induk, strok di dalam atau di luar lengkung dan profil warna gambar CMYK. Laporan import menyenaraikan setiap satunya dengan bilangannya.
- **Teks** disusun semula, jadi pemisah baris mungkin berubah. Fon yang tiada diganti dengan fon yang paling hampir.

Affinity tidak menerbitkan format failnya. Pembaca ini ditulis dengan bantuan AI berdasarkan huraian awam dan tidak disemak dalam Affinity. Jika lapisan tidak dapat dibaca, fail dibuka sebagai satu gambar dengan nota. Apabila hasilnya penting, eksport SVG atau PDF daripada Affinity.

Saiz fail dihadkan kepada 96 MB, dengan 32 juta piksel selepas dinyahkod. Pustaka aset, berus dan gaya tidak dibuka. Dalam terminal, `lolly affinity file.afdesign` mencetak butirannya, `--preview=preview.png` menulis pratonton dan `--output=design.json` menulis lapisan. [Sumber dan asal usul](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details Lukisan DXF dan pelan lantai
Fail ASCII dan binari yang disimpan oleh AutoCAD R12 hingga 2018 boleh dibuka. Setiap lapisan DXF menjadi kumpulan, dan setiap teks menjadi kotak teks. Lukisan diskalakan kepada kira-kira 2,400 piksel pada sisi panjangnya. Laporan import memberikan skala sebenar sebagai “one pixel is N mm”. Fail tanpa unit dibaca dalam milimeter.

- **Ditinggalkan, dan dikira dalam laporan:** rujukan luaran (XREF), susun atur ruang kertas, viewport, lapisan yang dimatikan atau dibekukan, arsiran, pepejal, garis penunjuk dan imej. Buka rujukan luaran sebagai failnya sendiri.
- **Fon:** Lolly tidak dapat melukis fon SHX, jadi teks itu menggunakan fon lalai.
- **Had:** 32 MB, 2 juta kod kumpulan, 250,000 entiti, 10,000 blok dan 2,000 lapisan Lolly Design. Blok dikembangkan sehingga lapan peringkat.

Dalam terminal, `lolly dxf plan.dxf` mencetak laporan. `--output=plan.svg` menulis pratonton, `--output=plan.json` menulis kotak dan `--layers=WALLS,DOORS` hanya mengekalkan lapisan tersebut.
:::

::: details Templat Bannerbear
Muat turun JSON templat V5, atau biarkan [`lw render-api inventory`](/info/work-move-from-render-api.html) menyimpan salinan setiap satunya. Buka fail itu di sini, atau jalankan `lolly import template.json`.

- **Dikekalkan:** teks, segi empat tepat, bulatan dan bingkai gambar, dengan kedudukan, saiz, putaran dan kelegapan. Nama lapisan menjadi id, jadi permintaan lama boleh menggunakan nama yang sama.
- **Dianggarkan:** bentuk SVG menjadi kotak biasa, sedia untuk diisi dengan karyanya.
- **Disenaraikan dan ditinggalkan:** gambar dan fon disenaraikan dan tidak dimuat turun. Kod QR, kod bar, penarafan, Lottie, gelombang audio, latar belakang animasi, kumpulan, lapisan tersembunyi dan lapisan tanpa kotak tetap ditinggalkan.

Import ini dibina daripada dokumentasi awam Bannerbear dan belum dijalankan dengan akaun sebenar. Bandingkan hasilnya dengan pratonton templat. Bannerbear V2 dan Placid hanya memberikan nama medan dan pratonton, jadi bina semula templat itu dengan melihatnya.
:::

<!--i:eti-film-->
## Jadikan video

Pilih **Sebagai adegan berjangka masa**, atau lepaskan fail pada galeri dan pilih **Jadikan video daripada bingkainya**. Setiap bingkai, papan atau halaman menjadi klip mengikut turutan. Pangkas klip, tambah muzik atau suara latar, kemudian eksport MP4, WebM, GIF atau APNG. [Editor jujukan](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Teruskan

- [Kongsi reka bentuk dengan peraturan](/info/create-a-tool.html): benarkan orang lain mengubah perkataan dan gambarnya.
- [Koreografi](/info/animating.html#choreograph-one-click-a-whole-motion-arc): animasikan lapisan halaman yang diimport.
- [Buat banyak versi](/info/batch.html#make-many-versions-of-one-design): satu fail siap bagi setiap baris hamparan.
- [Eksport fail](/info/exporting.html#word-opendocument-and-indesign): cetakan, web dan InDesign IDML.
- [Token reka bentuk](/info/design-tokens.html): bawa warna anda daripada Penpot atau Tokens Studio.

<!--i:eti-shield-check-->
## Had dan keselamatan

- Saiz fail dihadkan kepada 100 MB, dan dokumen Lolly Design kepada 20,000 lapisan dan 256 halaman.
- Karya SVG berhenti pada 2,000 elemen. Lolly menunjukkan amaran dan meninggalkan yang selebihnya.
- Lolly membuang skrip, pengendali peristiwa dan objek asing daripada setiap SVG, jadi tiada kod dalam fail yang dijalankan.
