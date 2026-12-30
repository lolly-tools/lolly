# Lolly pe Linux

Deschide lolly.tools în Chrome, Chromium, Edge sau Brave și alege **Instalează aplicația** în bara de adrese sau în meniu. Lolly primește propria fereastră și merge offline.

::: cards
- <!--i:globe--> **[Deschide lolly.tools](/)** Cea mai nouă versiune.
- <!--i:download--> **[Descarcă un pachet](#packages)** Versiunea %download{tumbleweed}, pentru openSUSE, Debian, Ubuntu, Arch și altele.
:::

- <!--g:laptop--> ![Un card cu cod pe un laptop, lângă cod și setările lui](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Ce poți face

::: cards
- <!--i:eti-code--> **Linia de comandă** Creează fișiere dintr-un script cu [linia de comandă](/info/cli.html).
- <!--i:eti-keyboard--> **Aplicația de terminal** Folosește Lolly într-un terminal cu [aplicația de terminal](/info/tui.html).
- <!--i:eti-folder-move--> **Adaugă un folder** Trage un folder întreg peste Resurse sau Proiecte.
- <!--i:eti-film--> **Screen Capture** Înregistrează o filă, o fereastră sau ecranul.
- <!--i:eti-search--> **Căutarea sistemului** Cu un pachet, îți găsești munca din [GNOME sau KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Încearcă acum

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Pachete

Pachetele sunt pentru x86_64, dacă numele nu spune arm64. Rămân la versiunea %download{tumbleweed} pentru că WebKitGTK, de care are nevoie aplicația pentru Linux, nu are încă [WebGPU](/info/supported-environments.html).

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 are propriul pachet:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Pe Leap 15.6, folosește Flatpak-ul. Pachetul are nevoie de un Rust mai nou decât cel din 15.6.
:::

::: details Debian și Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Adaugă depozitul Lolly în `/etc/pacman.conf`. Depozitul nu este încă semnat GPG, așa că linia `SigLevel` face o excepție doar pentru el.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Apoi instalează și actualizează cu pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Ca să construiești singur pachetul, folosește rețeta:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

Pe Hyprland și pe alte compozitoare wlroots, selectorul de culori și funcția de imagine de fundal au nevoie de un backend `xdg-desktop-portal`.
:::

::: details Flatpak
Flatpak-ul merge pe orice distribuție, inclusiv pe Fedora și pe desktopurile imuabile.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Descarcă [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), fă fișierul executabil și rulează-l.
:::

<!--i:eti-info-->
## Bine de știut

- Lolly nu a fost verificat încă într-un browser pe Linux. Browserul are nevoie de [WebGPU](/info/supported-environments.html).
- Depozitul Arch se actualizează prin pacman. Celelalte pachete nu se actualizează singure.
- Poți [verifica o descărcare](/info/install.html#check-a-download) înainte să instalezi.

Detalii verificate pe 30 decembrie 2026.
