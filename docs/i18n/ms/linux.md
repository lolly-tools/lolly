# Lolly pada Linux

Buka lolly.tools dalam Chrome, Chromium, Edge atau Brave dan pilih **Install app** dalam bar alamat atau menu. Lolly mendapat tetingkapnya sendiri dan berfungsi di luar talian.

::: cards
- <!--i:globe--> **[Buka lolly.tools](/)** Versi terbaharu.
- <!--i:download--> **[Muat turun pakej](#packages)** Versi %download{tumbleweed}, untuk openSUSE, Debian, Ubuntu, Arch dan lain-lain.
:::

- <!--g:laptop--> ![Kad kod pada komputer riba, di sebelah kod dan tetapannya](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Apa yang boleh anda lakukan

::: cards
- <!--i:eti-code--> **Baris perintah** Buat fail daripada skrip dengan [baris perintah](/info/cli.html).
- <!--i:eti-keyboard--> **Aplikasi terminal** Gunakan Lolly dalam terminal dengan [aplikasi terminal](/info/tui.html).
- <!--i:eti-folder-move--> **Lepaskan folder** Lepaskan satu folder penuh pada Aset atau Projek.
- <!--i:eti-film--> **Screen Capture** Rakam tab, tetingkap atau skrin.
- <!--i:eti-search--> **Carian desktop** Dengan pakej, cari kerja anda dari [GNOME atau KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Cuba sekarang

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Pakej

Pakej adalah untuk x86_64 melainkan namanya menyebut arm64. Versinya kekal pada %download{tumbleweed} kerana WebKitGTK, yang diperlukan oleh aplikasi Linux, belum mempunyai [WebGPU](/info/supported-environments.html).

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 mempunyai pakejnya sendiri:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Pada Leap 15.6, gunakan Flatpak. Pakej memerlukan Rust yang lebih baharu daripada yang ada pada 15.6.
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
Tambah repositori Lolly ke `/etc/pacman.conf`. Repositori itu belum ditandatangani dengan GPG, jadi baris `SigLevel` membuat pengecualian untuk repositori ini sahaja.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Kemudian pasang dan kemas kini dengan pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Untuk membina pakej itu sendiri, gunakan resipi ini:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

Pada Hyprland dan penggubah wlroots yang lain, pemilih warna dan ciri kertas dinding memerlukan backend `xdg-desktop-portal`.
:::

::: details Flatpak
Flatpak berfungsi pada mana-mana edaran, termasuk Fedora dan desktop tidak boleh ubah.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Muat turun [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), jadikan fail itu boleh laku dan jalankan fail itu.
:::

<!--i:eti-info-->
## Perlu tahu

- Lolly belum disemak dalam pelayar pada Linux. Pelayar memerlukan [WebGPU](/info/supported-environments.html).
- Repositori Arch dikemas kini melalui pacman. Pakej lain tidak mengemas kini dirinya sendiri.
- Anda boleh [menyemak muat turun](/info/install.html#check-a-download) sebelum memasang.

Butiran disemak pada 30 Disember 2026.
