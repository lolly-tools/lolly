# Lolly sa Linux

Buksan ang lolly.tools sa Chrome, Chromium, Edge o Brave at piliin ang **Install app** sa address bar o sa menu. Magkakaroon ng sariling window ang Lolly at gagana ito offline.

::: cards
- <!--i:globe--> **[Buksan ang lolly.tools](/)** Ang pinakabagong bersyon.
- <!--i:download--> **[Mag-download ng package](#packages)** Bersyon %download{tumbleweed}, para sa openSUSE, Debian, Ubuntu, Arch at iba pa.
:::

- <!--g:laptop--> ![Code card sa laptop, sa tabi ng code at mga setting nito](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Ano ang magagawa mo

::: cards
- <!--i:eti-code--> **Command line** Gumawa ng mga file mula sa script gamit ang [command line](/info/cli.html).
- <!--i:eti-keyboard--> **Terminal app** Gamitin ang Lolly sa terminal gamit ang [terminal app](/info/tui.html).
- <!--i:eti-folder-move--> **Mag-drop ng folder** Mag-drop ng buong folder sa Mga asset o Mga Project.
- <!--i:eti-film--> **Screen Capture** Mag-record ng tab, window o ng screen.
- <!--i:eti-search--> **Desktop search** Kung package ang gamit mo, hanapin ang gawa mo mula sa [GNOME o KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Subukan na

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Mga package

Para sa x86_64 ang mga package maliban kung arm64 ang nasa pangalan. Nananatili ang mga ito sa bersyon %download{tumbleweed} dahil wala pang [WebGPU](/info/supported-environments.html) ang WebKitGTK, na kailangan ng Linux app.

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
May sariling package ang Leap 16:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Sa Leap 15.6, gamitin ang Flatpak. Mas bagong Rust kaysa sa nasa 15.6 ang kailangan ng package.
:::

::: details Debian at Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Idagdag ang Lolly repository sa `/etc/pacman.conf`. Wala pang GPG signature ang repository, kaya gumagawa ang linyang `SigLevel` ng exception para lang sa repository na ito.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Pagkatapos, mag-install at mag-update gamit ang pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Para ikaw mismo ang mag-build ng package, gamitin ang recipe:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

Sa Hyprland at iba pang wlroots compositor, kailangan ng color picker at ng wallpaper feature ang isang `xdg-desktop-portal` backend.
:::

::: details Flatpak
Gumagana ang Flatpak sa kahit anong distribution, kasama ang Fedora at mga immutable desktop.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
I-download ang [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), gawing executable ang file at patakbuhin ito.
:::

<!--i:eti-info-->
## Mabuting malaman

- Hindi pa na-check ang Lolly sa browser sa Linux. Kailangan ng browser ang [WebGPU](/info/supported-environments.html).
- Nag-a-update sa pamamagitan ng pacman ang Arch repository. Hindi ina-update ang sarili ng ibang package.
- Puwede mong [i-check ang download](/info/install.html#check-a-download) bago ka mag-install.

Na-check ang mga detalye noong 30 Disyembre 2026.
