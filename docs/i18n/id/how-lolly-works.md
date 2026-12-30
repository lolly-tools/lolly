# Cara kerja Lolly

Sebuah alat Lolly memuat aturan untuk satu jenis file: tata letak, tipografi, warna dan bagian yang boleh diubah orang lain. Anda, rekan kerja, skrip atau agen AI mengisi kolomnya, dan setiap file mengikuti aturan itu.

<!--i:eti-repeat-->
## Satu alat, aturan Anda, banyak file

Siapkan alatnya sekali. Setelah itu setiap file mendapat huruf, warna dan jarak yang sama, dari satu kartu hingga satu spreadsheet dalam belasan bahasa.

![Alat Wordmark dengan kata Form diketik di kotak teks dan wordmark merah muda yang sudah jadi di samping kontrol](/info/shots/aud-rules-in-the-tool.svg)

Orang yang membuat file keseratus hanya mengetik kata-katanya, jadi lebih sedikit yang perlu diperiksa.

<!--i:eti-users-->
## Siapa yang menggunakan alat

Tiga peran dalam organisasi mengerjakan satu kartu kampanye.

![Desainer menetapkan aturan sekali dalam alat; pengembang menjalankannya dari skrip dan siapa pun dapat mengisi field-nya; keduanya menghasilkan file jadi](/info/diagrams/concepts/asset-relay.svg)

::: timeline
- <!--i:pentool--> **Desainer menetapkan aturannya.** Ia menata kartu di Lolly Design dengan huruf dan warna merek, lalu memilih kolom mana yang tetap bisa diisi. Ini cukup dilakukan sekali.
- <!--i:code--> **Pengembang memperluas pemakaiannya.** Alat yang sama berjalan setiap malam dalam skrip lewat baris perintah. Bagan terbaru atau versi bahasa baru siap setiap pagi.
- <!--i:people--> **Siapa pun mengisinya.** Seorang tenaga penjualan di pesawat, tanpa jaringan dan tanpa pelatihan desain, membuka alat itu dan membuat kartu untuk rapat besok.
:::

Grafik terbaru dari pengembang adalah render seperti ini, dibuat dari string data dan beberapa pengaturan:

![Bagan area bertumpuk dengan tiga seri dalam palet warna dingin, lengkap dengan sumbu, legenda dan judul](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3FchartType%3Darea%26stackMode%3Dstacked%26palette%3Dcool%26heading%3DProduct%2520mix%2520by%2520quarter%26full&width=1440&height=900&dpi=192&waitMs=2600&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-lifecycle-chart)

<!--i:eti-train-->
## Empat jalur menuju file

Setiap jalur menjalankan mesin yang sama pada alat yang sama, sehingga file yang dibuat skrip sama dengan yang Anda pratinjau di aplikasi.

Setiap kontrol di bawah dihasilkan dari input yang dideklarasikan di `tool.json`. Anda menulis satu baris manifest, host menggambar widget-nya, dan model yang sama itu menjalankan CLI maupun URL.

- <!--i:people--> **Di aplikasi, satu per satu.** Buka sebuah alat, isi kolomnya dan tekan **Ekspor**. [Buat file pertama Anda](/info/make-something.html) memandu Anda membuat satu file.
- <!--i:layers--> **Di aplikasi, banyak sekaligus.** [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) (`#/batch`) menerima tabel yang ditempel atau diimpor dan merender satu file jadi untuk setiap baris.
- <!--i:cpu--> **Dari skrip atau agen AI.** [CLI](/info/cli.html) menjalankan alat tanpa antarmuka, dan [server MCP](/info/mcp.html) memungkinkan agen menemukan dan menjalankan alat. Tautan ke sebuah alat sudah memuat inputnya.
- <!--i:server--> **Lewat server organisasi Anda.** [Lolly Work](/info/organisation.html) merender di server dengan proses masuk dan kebijakan alat organisasi Anda, menyimpan pekerjaan yang dapat dilanjutkan dan menyimpan hasilnya untuk diunduh atau dikirim setelah disetujui.

Jalur yang dapat digunakan tugas bergantung pada format alat dan kemampuan host. Beberapa format memerlukan browser, jadi baris perintah menyerahkannya ke lapisan browser. [Render dengan CLI](/info/cli-rendering.html) mencantumkan tempat setiap format dirender.

<!--i:eti-monitor-->
## Apa yang berjalan di mana

Pembuatan, penyuntingan dan ekspor berjalan di perangkat Anda, tanpa akun. Fitur yang memerlukan server, seperti Sync atau mengirim file ke layanan terhubung, hanya terhubung saat Anda menggunakan fitur itu. Dengan Lolly Work, proyek bersama, penyuntingan tim langsung, persetujuan dan tugas server menggunakan server organisasi Anda. [Apa yang berjalan di mana](/info/compare.html#what-runs-where) membandingkan kedua bagian tersebut.

<!--i:eti-graduation-cap-->
## Bacaan selanjutnya

- [Buat file pertama Anda](/info/make-something.html), untuk mencobanya sekarang.
- [Mulai](/info/quickstart.html), untuk memasukkan design system Anda sendiri.
- [Otomatisasikan](/info/builders.html), untuk baris perintah, tautan dan agen.
- [Arsitektur Lolly](/info/overview.html), untuk kontributor: mesin, shell dan aturan yang menyatukannya.
