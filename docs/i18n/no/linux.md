# Lolly på Linux

Åpne lolly.tools i Chrome, Chromium, Edge eller Brave og velg **Installer appen** i adressefeltet eller menyen. Lolly får sitt eget vindu og virker uten nett.

::: cards
- <!--i:globe--> **[Åpne lolly.tools](/)** Den nyeste versjonen.
- <!--i:download--> **[Last ned en pakke](#packages)** Versjon %download{tumbleweed}, for openSUSE, Debian, Ubuntu, Arch og andre.
:::

- <!--g:laptop--> ![Et kodekort på en bærbar datamaskin, ved siden av koden og innstillingene](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Dette kan du gjøre

::: cards
- <!--i:eti-code--> **Kommandolinje** Lag filer fra et skript med [kommandolinjen](/info/cli.html).
- <!--i:eti-keyboard--> **Terminalapp** Bruk Lolly i en terminal med [terminalappen](/info/tui.html).
- <!--i:eti-folder-move--> **Slipp en mappe** Slipp en hel mappe på Ressurser eller Prosjekter.
- <!--i:eti-film--> **Screen Capture** Ta opp en fane, et vindu eller skjermen.
- <!--i:eti-search--> **Søk i systemet** Med en pakke finner du arbeidet ditt fra [GNOME eller KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Prøv en nå

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Pakker

Pakkene er for x86_64 med mindre navnet sier arm64. De blir på versjon %download{tumbleweed} fordi WebKitGTK, som Linux-appen trenger, ikke har [WebGPU](/info/supported-environments.html) ennå.

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 har sin egen pakke:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

På Leap 15.6 bruker du Flatpak-pakken. Den vanlige pakken krever en nyere Rust enn den 15.6 har.
:::

::: details Debian og Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Legg til Lolly-pakkebrønnen i `/etc/pacman.conf`. Pakkebrønnen er ikke GPG-signert ennå, så `SigLevel`-linjen gjør et unntak bare for den.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Installer og oppdater deretter med pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Bruk oppskriften hvis du vil bygge pakken selv:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

På Hyprland og andre wlroots-kompositorer trenger fargevelgeren og bakgrunnsbildefunksjonen en `xdg-desktop-portal`-backend.
:::

::: details Flatpak
Flatpak-pakken virker på alle distribusjoner, også Fedora og uforanderlige skrivebord.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Last ned [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), gjør filen kjørbar og kjør den.
:::

<!--i:eti-info-->
## Greit å vite

- Lolly er ikke sjekket i en nettleser på Linux ennå. Nettleseren trenger [WebGPU](/info/supported-environments.html).
- Pakkebrønnen for Arch oppdateres gjennom pacman. Andre pakker oppdaterer seg ikke selv.
- Du kan [sjekke en nedlasting](/info/install.html#check-a-download) før du installerer.

Opplysningene ble sjekket 30. desember 2026.
