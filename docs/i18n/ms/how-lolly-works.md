# Cara Lolly berfungsi

Alat Lolly menyimpan peraturan untuk satu jenis fail: susun atur, tipografi, warna dan bahagian yang boleh diubah oleh orang lain. Anda, rakan sekerja, skrip atau ejen AI mengisi medannya, dan setiap fail mengikut peraturan itu.

<!--i:eti-repeat-->
## Satu alat, peraturan anda, banyak fail

Sediakan alat sekali. Setiap fail kemudian mendapat tipografi, warna dan jarak yang sama, daripada satu kad hingga satu hamparan penuh baris dalam sedozen bahasa.

![Alat Wordmark dengan perkataan Form ditaip dalam kotak teks dan tulisan logo merah jambu yang siap di sebelah kawalan](/info/shots/aud-rules-in-the-tool.svg)

Orang yang membuat fail keseratus hanya menaip perkataannya, jadi kurang yang perlu disemak.

<!--i:eti-users-->
## Siapa yang menggunakan alat

Tiga peranan dalam organisasi mengusahakan satu kad kempen.

![Pereka menetapkan peraturan sekali dalam alat; pembangun menjalankannya daripada skrip dan sesiapa sahaja boleh mengisi medannya; kedua-duanya menghasilkan fail siap](/info/diagrams/concepts/asset-relay.svg)

::: timeline
- <!--i:pentool--> **Pereka menetapkan peraturan.** Pereka menyusun kad dalam Lolly Design dengan tipografi dan warna jenama, kemudian memilih medan yang kekal terbuka. Ini dibuat sekali sahaja.
- <!--i:code--> **Pembangun memperbanyakkannya.** Alat yang sama berjalan dalam skrip setiap malam melalui baris perintah. Carta baharu atau versi bahasa baharu sedia setiap pagi.
- <!--i:people--> **Sesiapa sahaja boleh mengisinya.** Wakil jualan di dalam kapal terbang, tanpa rangkaian dan tanpa latihan reka bentuk, membuka alat itu dan membuat kad untuk mesyuarat esok.
:::

Carta terkini pembangun ialah render seperti ini, dibuat daripada rentetan data dan beberapa tetapan:

![Carta kawasan bertindan yang bertajuk, dengan tiga sirinya dalam palet dingin, bersama paksi, petunjuk dan tajuk](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3FchartType%3Darea%26stackMode%3Dstacked%26palette%3Dcool%26heading%3DProduct%2520mix%2520by%2520quarter%26full&width=1440&height=900&dpi=192&waitMs=2600&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-lifecycle-chart)

<!--i:eti-train-->
## Empat laluan untuk menghasilkan fail

Setiap laluan menjalankan enjin yang sama pada alat yang sama, jadi fail yang dihasilkan oleh skrip sepadan dengan fail yang anda pratonton dalam apl.

Setiap kawalan di bawah dijana daripada input yang diisytiharkan dalam `tool.json`. Anda menulis baris manifest, hos melukis widget, dan model yang sama memacu CLI dan URL.

- <!--i:people--> **Dalam aplikasi, satu demi satu.** Buka alat, isi medan dan tekan **Eksport**. [Buat fail pertama anda](/info/make-something.html) membimbing anda membuat satu.
- <!--i:layers--> **Dalam aplikasi, banyak sekali gus.** [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) (`#/batch`) menerima jadual yang ditampal atau diimport dan merender satu fail siap bagi setiap baris.
- <!--i:cpu--> **Daripada skrip atau ejen AI.** [CLI](/info/cli.html) menjalankan alat tanpa antara muka, dan [pelayan MCP](/info/mcp.html) membolehkan ejen menemui dan menjalankan alat. Pautan ke alat menyertakan inputnya.
- <!--i:server--> **Melalui pelayan organisasi anda.** [Lolly Work](/info/organisation.html) merender pada pelayan mengikut log masuk dan dasar alat organisasi anda, menyimpan tugas yang boleh disambung semula dan menyimpan output untuk dimuat turun atau dihantar selepas diluluskan.

Laluan yang boleh digunakan oleh sesuatu tugas bergantung pada format alat dan keupayaan hos. Sesetengah format memerlukan pelayar, jadi baris perintah menyerahkannya kepada lapisan pelayar. [Render dengan CLI](/info/cli-rendering.html) menyenaraikan tempat setiap format dirender.

<!--i:eti-monitor-->
## Apa berjalan di mana

Pembuatan, penyuntingan dan eksport berjalan pada peranti anda, tanpa akaun. Ciri yang memerlukan pelayan, seperti Sync atau penghantaran fail ke perkhidmatan yang disambungkan, hanya menyambung apabila anda menggunakan ciri itu. Dengan Lolly Work, projek dikongsi, penyuntingan langsung oleh pasukan, kelulusan dan tugas pelayan menggunakan pelayan organisasi anda. [Apa berjalan di mana](/info/compare.html#what-runs-where) membandingkan kedua-dua bahagian itu sebelah menyebelah.

<!--i:eti-graduation-cap-->
## Bacaan seterusnya

- [Buat fail pertama anda](/info/make-something.html), untuk mencubanya sekarang.
- [Mula](/info/quickstart.html), untuk memasukkan sistem reka bentuk anda sendiri.
- [Automasikan](/info/builders.html), untuk baris perintah, pautan dan ejen.
- [Seni bina Lolly](/info/overview.html), untuk penyumbang: enjin, cangkerang dan peraturan yang menyatukannya.
