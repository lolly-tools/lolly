# Lolly na Linuxu

Otevři lolly.tools v prohlížeči Chrome, Chromium, Edge nebo Brave a v adresním řádku nebo v nabídce zvol **Install app**. Lolly dostane vlastní okno a funguje offline.

::: cards
- <!--i:globe--> **[Otevři lolly.tools](/)** Nejnovější verze.
- <!--i:download--> **[Stáhni si balíček](#packages)** Verze %download{tumbleweed}, pro openSUSE, Debian, Ubuntu, Arch a další.
:::

- <!--g:laptop--> ![Karta s kódem na notebooku, vedle ní kód a jeho nastavení](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Co můžeš dělat

::: cards
- <!--i:eti-code--> **Příkazový řádek** Vytvářej soubory ze skriptu pomocí [příkazového řádku](/info/cli.html).
- <!--i:eti-keyboard--> **Terminálová aplikace** Používej Lolly v terminálu s [terminálovou aplikací](/info/tui.html).
- <!--i:eti-folder-move--> **Přetažení složky** Přetáhni celou složku na Assety nebo Projekty.
- <!--i:eti-film--> **Screen Capture** Nahraj kartu, okno nebo celou obrazovku.
- <!--i:eti-search--> **Hledání v systému** S balíčkem najdeš svou práci z [GNOME nebo KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Hned si to zkus

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Balíčky

Balíčky jsou pro x86_64, pokud název neuvádí arm64. Zůstávají na verzi %download{tumbleweed}, protože WebKitGTK, které linuxová aplikace potřebuje, zatím nemá [WebGPU](/info/supported-environments.html).

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 má vlastní balíček:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Na Leap 15.6 použij Flatpak. Balíček potřebuje novější Rust, než má 15.6.
:::

::: details Debian a Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Přidej repozitář Lolly do `/etc/pacman.conf`. Repozitář zatím není podepsaný pomocí GPG, takže řádek `SigLevel` udělá výjimku jen pro tento repozitář.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Pak instaluj a aktualizuj přes pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Pokud chceš balíček sestavit sám, použij předpis:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

V prostředí Hyprland a dalších kompozitorech wlroots potřebuje kapátko barev i funkce tapety backend `xdg-desktop-portal`.
:::

::: details Flatpak
Flatpak funguje v každé distribuci, včetně Fedory a neměnných (immutable) desktopů.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Stáhni [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), nastav soubor jako spustitelný a spusť ho.
:::

<!--i:eti-info-->
## Dobré vědět

- V prohlížeči na Linuxu jsme Lolly zatím nevyzkoušeli. Prohlížeč potřebuje [WebGPU](/info/supported-environments.html).
- Repozitář pro Arch se aktualizuje přes pacman. Ostatní balíčky se samy neaktualizují.
- Před instalací můžeš [stažený soubor zkontrolovat](/info/install.html#check-a-download).

Údaje ověřeny 30. prosince 2026.
