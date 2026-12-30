# Lolly w Linuksie

Otwórz lolly.tools w Chrome, Chromium, Edge lub Brave i wybierz **Install app** na pasku adresu albo w menu. Lolly dostanie własne okno i będzie działać offline.

::: cards
- <!--i:globe--> **[Otwórz lolly.tools](/)** Najnowsza wersja.
- <!--i:download--> **[Pobierz pakiet](#packages)** Wersja %download{tumbleweed}, dla openSUSE, Debiana, Ubuntu, Archa i innych.
:::

- <!--g:laptop--> ![Karta z kodem na laptopie, obok kodu i jego ustawień](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Co możesz robić

::: cards
- <!--i:eti-code--> **Wiersz poleceń** Twórz pliki ze skryptu za pomocą [wiersza poleceń](/info/cli.html).
- <!--i:eti-keyboard--> **Aplikacja terminalowa** Używaj Lolly w terminalu dzięki [aplikacji terminalowej](/info/tui.html).
- <!--i:eti-folder-move--> **Upuszczanie folderu** Upuść cały folder na Zasoby lub Projekty.
- <!--i:eti-film--> **Screen Capture** Nagraj kartę, okno lub cały ekran.
- <!--i:eti-search--> **Wyszukiwanie w systemie** Z pakietem znajdziesz swoją pracę z poziomu [GNOME lub KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Wypróbuj teraz

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Pakiety

Pakiety są dla x86_64, chyba że nazwa zawiera arm64. Pozostają w wersji %download{tumbleweed}, bo WebKitGTK, którego potrzebuje aplikacja dla Linuksa, nie ma jeszcze [WebGPU](/info/supported-environments.html).

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 ma własny pakiet:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

W Leap 15.6 użyj Flatpaka. Pakiet wymaga nowszego Rusta niż ten w 15.6.
:::

::: details Debian i Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Dodaj repozytorium Lolly do `/etc/pacman.conf`. Repozytorium nie jest jeszcze podpisane GPG, więc wiersz `SigLevel` robi wyjątek tylko dla tego repozytorium.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Potem instaluj i aktualizuj przez pacmana:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Aby samodzielnie zbudować pakiet, użyj przepisu:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

W Hyprlandzie i innych kompozytorach wlroots próbnik kolorów i funkcja tapety wymagają backendu `xdg-desktop-portal`.
:::

::: details Flatpak
Flatpak działa w każdej dystrybucji, także w Fedorze i na niezmiennych (immutable) systemach desktopowych.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Pobierz [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), nadaj plikowi prawo wykonywania i uruchom go.
:::

<!--i:eti-info-->
## Warto wiedzieć

- Nie sprawdziliśmy jeszcze Lolly w przeglądarce w Linuksie. Przeglądarka musi mieć [WebGPU](/info/supported-environments.html).
- Repozytorium Archa aktualizuje się przez pacmana. Inne pakiety nie aktualizują się automatycznie.
- Przed instalacją możesz [sprawdzić pobrany plik](/info/install.html#check-a-download).

Informacje sprawdzone 30 grudnia 2026.
