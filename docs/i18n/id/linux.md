# Lolly di Linux

Buka lolly.tools di Chrome, Chromium, Edge atau Brave dan pilih **Instal aplikasi** di bilah alamat atau menu. Lolly mendapat jendela sendiri dan berfungsi offline.

::: cards
- <!--i:globe--> **[Buka lolly.tools](/)** Versi terbaru.
- <!--i:download--> **[Unduh paket](#packages)** Versi %download{tumbleweed}, untuk openSUSE, Debian, Ubuntu, Arch dan lainnya.
:::

- <!--g:laptop--> ![Kartu kode di laptop, di samping kode dan pengaturannya](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Yang bisa Anda lakukan

::: cards
- <!--i:eti-code--> **Baris perintah** Buat file dari skrip dengan [baris perintah](/info/cli.html).
- <!--i:eti-keyboard--> **Aplikasi terminal** Gunakan Lolly di terminal dengan [aplikasi terminal](/info/tui.html).
- <!--i:eti-folder-move--> **Lepas folder** Lepas satu folder utuh ke Aset atau Proyek.
- <!--i:eti-film--> **Screen Capture** Rekam tab, jendela atau layar.
- <!--i:eti-search--> **Pencarian desktop** Dengan paket, temukan pekerjaan Anda dari [GNOME atau KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Coba sekarang

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Paket

Paket dibuat untuk x86_64 kecuali namanya menyebutkan arm64. Versinya tetap di %download{tumbleweed} karena WebKitGTK, yang dibutuhkan aplikasi Linux, belum memiliki [WebGPU](/info/supported-environments.html).

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 memiliki paketnya sendiri:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Di Leap 15.6, gunakan Flatpak. Paket memerlukan Rust yang lebih baru daripada yang ada di 15.6.
:::

::: details Debian dan Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Tambahkan repositori Lolly ke `/etc/pacman.conf`. Repositori ini belum ditandatangani dengan GPG, jadi baris `SigLevel` membuat pengecualian untuk repositori ini saja.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Lalu instal dan perbarui dengan pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Untuk membangun paketnya sendiri, gunakan resep ini:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

Di Hyprland dan compositor wlroots lainnya, pemilih warna dan fitur wallpaper memerlukan backend `xdg-desktop-portal`.
:::

::: details Flatpak
Flatpak berfungsi di distribusi apa pun, termasuk Fedora dan desktop immutable.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Unduh [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), jadikan file itu dapat dieksekusi, lalu jalankan.
:::

<!--i:eti-info-->
## Perlu diketahui

- Lolly belum diperiksa di browser pada Linux. Browser memerlukan [WebGPU](/info/supported-environments.html).
- Repositori Arch diperbarui melalui pacman. Paket lain tidak memperbarui dirinya sendiri.
- Anda bisa [memeriksa unduhan](/info/install.html#check-a-download) sebelum menginstal.

Detail diperiksa pada 30 Desember 2026.
