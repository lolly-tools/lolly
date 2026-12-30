# Lolly unter Linux

Öffnen Sie lolly.tools in Chrome, Chromium, Edge oder Brave und wählen Sie in der Adressleiste oder im Menü **App installieren**. Lolly bekommt ein eigenes Fenster und funktioniert offline.

::: cards
- <!--i:globe--> **[lolly.tools öffnen](/)** Die neueste Version.
- <!--i:download--> **[Ein Paket herunterladen](#packages)** Version %download{tumbleweed}, für openSUSE, Debian, Ubuntu, Arch und andere.
:::

- <!--g:laptop--> ![Eine Codekarte auf einem Laptop, neben dem Code und seinen Einstellungen](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Was Sie tun können

::: cards
- <!--i:eti-code--> **Befehlszeile** Erstellen Sie Dateien aus einem Skript mit der [Befehlszeile](/info/cli.html).
- <!--i:eti-keyboard--> **Terminal-App** Nutzen Sie Lolly in einem Terminal mit der [Terminal-App](/info/tui.html).
- <!--i:eti-folder-move--> **Einen Ordner ablegen** Ziehen Sie einen ganzen Ordner auf „Assets“ oder „Projekte“.
- <!--i:eti-film--> **Screen Capture** Nehmen Sie einen Tab, ein Fenster oder den Bildschirm auf.
- <!--i:eti-search--> **Desktop-Suche** Mit einem Paket finden Sie Ihre Arbeit aus [GNOME oder KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Gleich ausprobieren

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Pakete

Die Pakete sind für x86_64, sofern im Namen nicht arm64 steht. Sie bleiben bei Version %download{tumbleweed}, weil WebKitGTK, das die Linux-App braucht, noch kein [WebGPU](/info/supported-environments.html) hat.

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 hat ein eigenes Paket:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Verwenden Sie unter Leap 15.6 das Flatpak. Das Paket braucht ein neueres Rust, als 15.6 hat.
:::

::: details Debian und Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Fügen Sie das Lolly-Repository in `/etc/pacman.conf` hinzu. Das Repository ist noch nicht mit GPG signiert, daher macht die Zeile `SigLevel` eine Ausnahme nur für dieses Repository.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Installieren und aktualisieren Sie dann mit pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Wenn Sie das Paket selbst bauen möchten, verwenden Sie das Rezept:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

Unter Hyprland und anderen wlroots-Compositors brauchen die Farbpipette und die Hintergrundbild-Funktion ein `xdg-desktop-portal`-Backend.
:::

::: details Flatpak
Das Flatpak läuft auf jeder Distribution, auch auf Fedora und unveränderlichen Desktops.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Laden Sie [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage) herunter, machen Sie die Datei ausführbar und führen Sie sie aus.
:::

<!--i:eti-info-->
## Gut zu wissen

- Lolly wurde noch nicht in einem Browser unter Linux geprüft. Der Browser braucht [WebGPU](/info/supported-environments.html).
- Das Arch-Repository aktualisiert sich über pacman. Andere Pakete aktualisieren sich nicht selbst.
- Sie können [einen Download prüfen](/info/install.html#check-a-download), bevor Sie installieren.

Angaben geprüft am 30. Dezember 2026.
