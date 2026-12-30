# Linux'ta Lolly

lolly.tools adresini Chrome, Chromium, Edge veya Brave'de aç ve adres çubuğundan ya da menüden **Uygulamayı yükle** seçeneğini seç. Lolly kendi penceresinde açılır ve çevrimdışı çalışır.

::: cards
- <!--i:globe--> **[lolly.tools'u aç](/)** En yeni sürüm.
- <!--i:download--> **[Paket indir](#packages)** Sürüm %download{tumbleweed}; openSUSE, Debian, Ubuntu, Arch ve diğerleri için.
:::

- <!--g:laptop--> ![Dizüstü bilgisayarda bir kod kartı, yanında kodu ve ayarları](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Neler yapabilirsin

::: cards
- <!--i:eti-code--> **Komut satırı** [Komut satırıyla](/info/cli.html) bir betikten dosya üret.
- <!--i:eti-keyboard--> **Terminal uygulaması** Lolly'yi terminalde [terminal uygulamasıyla](/info/tui.html) kullan.
- <!--i:eti-folder-move--> **Klasör bırak** Bir klasörün tamamını Varlıklar'ın veya Projeler'in üstüne bırak.
- <!--i:eti-film--> **Screen Capture** Bir sekmeyi, pencereyi veya ekranı kaydet.
- <!--i:eti-search--> **Masaüstü araması** Paketle kurduysan işlerini [GNOME veya KDE](/info/search.html)'den bul.
:::

<!--i:eti-sparkles-->
## Hemen birini dene

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Paketler

Adında arm64 yazmayan paketler x86_64 içindir. Linux uygulamasının ihtiyaç duyduğu WebKitGTK'de henüz [WebGPU](/info/supported-environments.html) olmadığı için paketler %download{tumbleweed} sürümünde kalır.

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16'nın kendi paketi var:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Leap 15.6'da Flatpak'i kullan. Paket, 15.6'dakinden daha yeni bir Rust gerektirir.
:::

::: details Debian ve Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Lolly deposunu `/etc/pacman.conf` dosyasına ekle. Depo henüz GPG ile imzalı değil; `SigLevel` satırı bu yüzden yalnızca bu depo için bir istisna tanır.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Sonra pacman ile kur ve güncelle:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Paketi kendin derlemek için tarifi kullan:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

Hyprland ve diğer wlroots birleştiricilerinde renk seçici ve duvar kâğıdı özelliği için bir `xdg-desktop-portal` arka ucu gerekir.
:::

::: details Flatpak
Flatpak, Fedora ve değişmez masaüstleri dahil her dağıtımda çalışır.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
[`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage) dosyasını indir, çalıştırılabilir yap ve çalıştır.
:::

<!--i:eti-info-->
## Bilmen iyi olur

- Lolly henüz Linux'ta bir tarayıcıda kontrol edilmedi. Tarayıcıda [WebGPU](/info/supported-environments.html) olmalı.
- Arch deposu pacman üzerinden güncellenir. Diğer paketler kendini güncellemez.
- Kurmadan önce [indirmeyi doğrulayabilirsin](/info/install.html#check-a-download).

Bilgiler 30 Aralık 2026'da kontrol edildi.
