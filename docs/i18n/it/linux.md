# Lolly su Linux

Apri lolly.tools in Chrome, Chromium, Edge o Brave e scegli **Installa app** nella barra degli indirizzi o nel menu. Lolly ha la sua finestra e funziona offline.

::: cards
- <!--i:globe--> **[Apri lolly.tools](/)** La versione più recente.
- <!--i:download--> **[Scarica un pacchetto](#packages)** Versione %download{tumbleweed}, per openSUSE, Debian, Ubuntu, Arch e altre.
:::

- <!--g:laptop--> ![Una card di codice su un portatile, accanto al codice e alle sue impostazioni](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Cosa puoi fare

::: cards
- <!--i:eti-code--> **Riga di comando** Crea file da uno script con la [riga di comando](/info/cli.html).
- <!--i:eti-keyboard--> **App per terminale** Usa Lolly in un terminale con l'[app per terminale](/info/tui.html).
- <!--i:eti-folder-move--> **Rilascia una cartella** Rilascia una cartella intera su Risorse o Progetti.
- <!--i:eti-film--> **Screen Capture** Registra una scheda, una finestra o lo schermo.
- <!--i:eti-search--> **Ricerca del desktop** Con un pacchetto, trova il tuo lavoro da [GNOME o KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Provane uno ora

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Pacchetti

I pacchetti sono per x86_64, salvo quando il nome indica arm64. Restano alla versione %download{tumbleweed} perché WebKitGTK, che serve all'app Linux, non ha ancora [WebGPU](/info/supported-environments.html).

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 ha un suo pacchetto:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Su Leap 15.6 usa il Flatpak. Il pacchetto richiede una versione di Rust più recente di quella di 15.6.
:::

::: details Debian e Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Aggiungi il repository Lolly a `/etc/pacman.conf`. Il repository non è ancora firmato con GPG, quindi la riga `SigLevel` fa un'eccezione solo per questo repository.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Poi installa e aggiorna con pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Per compilare tu il pacchetto, usa la ricetta:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

Su Hyprland e altri compositor wlroots, il selettore di colore e la funzione per lo sfondo del desktop richiedono un backend `xdg-desktop-portal`.
:::

::: details Flatpak
Il Flatpak funziona su qualsiasi distribuzione, comprese Fedora e quelle con desktop immutabile.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Scarica [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), rendi il file eseguibile e avvialo.
:::

<!--i:eti-info-->
## Buono a sapersi

- Lolly non è ancora stato verificato in un browser su Linux. Il browser ha bisogno di [WebGPU](/info/supported-environments.html).
- Il repository Arch si aggiorna con pacman. Gli altri pacchetti non si aggiornano da soli.
- Puoi [controllare un download](/info/install.html#check-a-download) prima di installare.

Dati verificati il 30 dicembre 2026.
