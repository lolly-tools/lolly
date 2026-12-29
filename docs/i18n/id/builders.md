# Lolly untuk Pembangun

Dokumentasi teknis - untuk siapa pun yang membuat tool, mengintegrasikan Lolly ke dalam sebuah pipeline, meng-host-nya sendiri, atau memperluas platform ini.

**Apa manfaatnya bagi Anda.** Bangun sebuah tool sekali dan permintaan itu berhenti kembali kepada Anda. Permintaan berulang "bisa tolong buatkan saya…" yang menghabiskan sore hari Anda berubah menjadi template yang diisi sendiri oleh orang lain - dengan benar, tanpa melibatkan Anda. Karya Anda adalah HTML/CSS/JS biasa: terkontrol versi, dapat di-diff, dapat ditinjau, dan berjalan di atas engine terbuka tanpa vendor lock-in, sehingga tetap menjadi milik Anda. Otomatiskan proses produksi dan waktu Anda tercurah untuk masalah yang menarik, bukan untuk ekspor yang kesepuluh ribu.

Lolly adalah **engine** yang agnostik terhadap platform dan menjalankan jalur render yang sama di beberapa **shell** (web PWA, Tauri desktop/mobile, CLI, TUI). Tool adalah **data, bukan kode yang di-bundle** - sebuah manifest ditambah template ditambah hook opsional - sehingga tool baru dirilis tanpa pembaruan aplikasi. Mulailah dengan [Ikhtisar](/info/overview.html) untuk arsitekturnya, lalu ikuti jalur yang sesuai dengan apa yang sedang Anda bangun.

Baru mengenal platform ini? **[Mulai Cepat](/info/quickstart.html)** menyiapkan sebuah brand dan render pertama Anda sebelum Anda mendalaminya lebih jauh.

## Memahami arsitektur



- **[Ikhtisar](/info/overview.html)** - mengapa Lolly ada, pemisahan engine/shell/tools, capability bridge, dan komitmen arsitektur yang sudah ditetapkan.
- **[Token Desain](/info/design-tokens.html)** - model token DTCG yang digunakan untuk mengekspresikan brand, dan bagaimana tool mengonsumsinya.

## Membuat tool

Setiap kontrol di bawah dihasilkan dari input yang dideklarasikan di `tool.json`. Anda menulis satu baris manifest, host menggambar widget-nya, dan model yang sama itu menjalankan CLI maupun URL.

![One declared input, one generated control: a url, a colour, a select, a number, a boolean](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D&width=1240&height=860&dpi=192&waitMs=2000&walker=1&format=svg&dark=1&css=%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A%23tool-inputs%20details%3Afirst-of-type%20%3E%20summary%3Bwait%3A500&filename=aud-manifest-controls)

**[Lolly Chart](/info/chart.html)** · [`section`](/info/tool-inputs.html)

- **[Membuat Tool](/info/authoring-tools.html)** - panduan lengkap: manifest, template, gaya, hook, komposisi, dan publikasi.
- **[Membuat Aset](/info/authoring-assets.html)** - aset katalog, tier, lokal, palet, ikon yang dapat ditema, dan font.
- **[Host API](/info/host-api.html)** - capability bridge `HostV1` yang menjadi dasar penulisan setiap tool (satu-satunya API yang dilihat tool).
- **[Mode URL](/info/url-mode.html)** - setiap input sebagai parameter URL; parameter cadangan, encoding ringkas, dan tautan terpaket.

## Menjalankan & mengintegrasikan

- **[CLI](/info/cli.html)** - render headless; jalur render yang sama seperti GUI, dijalankan oleh argv `--foo=bar`.
- **[TUI](/info/tui.html)** - shell terminal interaktif.
- **[Server MCP](/info/mcp.html)** - endpoint native yang memungkinkan agen AI menemukan dan menjalankan tool.
- **[Agen AI](/info/ai-agents.html)** - menjalankan Lolly dari sebuah model: URL adalah API-nya.
- **[Ekstensi Chrome](/info/extension.html)** - menangkap URL langsung sebagai aset yang dapat digunakan ulang.

## Merilis & mengoperasikannya

- **[Panduan Build](/info/build-guide.html)** - build setiap target: CLI, TUI, desktop, mobile.
- **[Penerapan](/info/deployment.html)** - aplikasi web, aplikasinya, dan layanan backend; tempat setiap bagian berjalan.
- **[Konfigurasi](/info/configuration.html)** - profil, brand pack, capability gating, feature flag, dan validasi katalog.

## Kepercayaan & data

**[Content Credentials](/info/creative-rights.html)** · [Lolly Verify](/#/verify)

- **[Identitas Content Credentials](/info/content-credentials-identity.html)** - penandatanganan yang diterbitkan CA untuk C2PA di perangkat; kontrak engine dan runbook operator.
- **[Transfer Data](/info/data-transfer.html)** - bundel `lolly-backup`: envelope, integritas, dan jaminan lintas-shell.
- **[Tentang](/info/about.html)** - proyek ini, batasan lisensinya, dan repositorinya.
