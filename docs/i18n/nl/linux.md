# Lolly op Linux

Open lolly.tools in Chrome, Chromium, Edge of Brave en kies **App installeren** in de adresbalk of het menu. Lolly krijgt een eigen venster en werkt offline.

::: cards
- <!--i:globe--> **[Open lolly.tools](/)** De nieuwste versie.
- <!--i:download--> **[Download een pakket](#packages)** Versie %download{tumbleweed}, voor openSUSE, Debian, Ubuntu, Arch en andere.
:::

- <!--g:laptop--> ![Een codekaart op een laptop, naast de code en de instellingen](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Wat je kunt doen

::: cards
- <!--i:eti-code--> **Opdrachtregel** Maak bestanden vanuit een script met de [opdrachtregel](/info/cli.html).
- <!--i:eti-keyboard--> **Terminalapp** Gebruik Lolly in een terminal met de [terminalapp](/info/tui.html).
- <!--i:eti-folder-move--> **Een map slepen** Sleep een hele map naar Assets of Projecten.
- <!--i:eti-film--> **Screen Capture** Neem een tabblad, een venster of het scherm op.
- <!--i:eti-search--> **Zoeken op je bureaublad** Met een pakket vind je je werk vanuit [GNOME of KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Probeer er nu een

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Pakketten

Pakketten zijn voor x86_64, tenzij er arm64 in de naam staat. Ze blijven op versie %download{tumbleweed}, omdat WebKitGTK, dat de Linux-app nodig heeft, nog geen [WebGPU](/info/supported-environments.html) heeft.

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 heeft een eigen pakket:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Gebruik op Leap 15.6 de Flatpak. Het pakket heeft een nieuwere Rust nodig dan 15.6 heeft.
:::

::: details Debian en Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Voeg de Lolly-repository toe aan `/etc/pacman.conf`. De repository is nog niet met GPG ondertekend, dus de regel `SigLevel` maakt alleen voor deze repository een uitzondering.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Installeer en update daarna met pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Wil je het pakket zelf bouwen, gebruik dan het recept:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

Op Hyprland en andere wlroots-compositors hebben de kleurkiezer en de achtergrondfunctie een `xdg-desktop-portal`-backend nodig.
:::

::: details Flatpak
De Flatpak werkt op elke distributie, ook op Fedora en onveranderlijke desktops.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Download [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), maak het bestand uitvoerbaar en voer het uit.
:::

<!--i:eti-info-->
## Goed om te weten

- Lolly is nog niet in een browser op Linux gecontroleerd. De browser heeft [WebGPU](/info/supported-environments.html) nodig.
- De Arch-repository wordt bijgewerkt via pacman. Andere pakketten werken zichzelf niet bij.
- Je kunt [een download controleren](/info/install.html#check-a-download) voordat je installeert.

Gecontroleerd op 30 december 2026.
