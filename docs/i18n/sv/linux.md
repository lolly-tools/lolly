# Lolly på Linux

Öppna lolly.tools i Chrome, Chromium, Edge eller Brave och välj **Installera app** i adressfältet eller menyn. Lolly får ett eget fönster och fungerar offline.

::: cards
- <!--i:globe--> **[Öppna lolly.tools](/)** Den senaste versionen.
- <!--i:download--> **[Ladda ner ett paket](#packages)** Version %download{tumbleweed}, för openSUSE, Debian, Ubuntu, Arch med flera.
:::

- <!--g:laptop--> ![Ett kodkort på en bärbar dator, bredvid koden och inställningarna](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Vad du kan göra

::: cards
- <!--i:eti-code--> **Kommandorad** Skapa filer från ett skript med [kommandoraden](/info/cli.html).
- <!--i:eti-keyboard--> **Terminalapp** Använd Lolly i en terminal med [terminalappen](/info/tui.html).
- <!--i:eti-folder-move--> **Släpp en mapp** Släpp en hel mapp på Tillgångar eller Projekt.
- <!--i:eti-film--> **Screen Capture** Spela in en flik, ett fönster eller hela skärmen.
- <!--i:eti-search--> **Sökning på skrivbordet** Med ett paket hittar du ditt arbete från [GNOME eller KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Prova en nu

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Paket

Paketen är för x86_64 om namnet inte säger arm64. De stannar på version %download{tumbleweed} eftersom WebKitGTK, som Linux-appen behöver, inte har [WebGPU](/info/supported-environments.html) än.

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 har ett eget paket:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

På Leap 15.6 använder du Flatpak-versionen. Paketet kräver en nyare Rust än den som finns i 15.6.
:::

::: details Debian och Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Lägg till Lollys paketförråd i `/etc/pacman.conf`. Förrådet är inte GPG-signerat än, så raden `SigLevel` gör ett undantag bara för det här förrådet.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Installera och uppdatera sedan med pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Om du vill bygga paketet själv använder du receptet:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

På Hyprland och andra wlroots-kompositorer behöver färgväljaren och bakgrundsfunktionen en `xdg-desktop-portal`-backend.
:::

::: details Flatpak
Flatpak-versionen fungerar på alla distributioner, även Fedora och oföränderliga skrivbord.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Ladda ner [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), gör filen körbar och kör den.
:::

<!--i:eti-info-->
## Bra att veta

- Lolly har inte kontrollerats i en webbläsare på Linux än. Webbläsaren måste ha [WebGPU](/info/supported-environments.html).
- Arch-förrådet uppdateras via pacman. Andra paket uppdaterar sig inte själva.
- Du kan [kontrollera en nedladdning](/info/install.html#check-a-download) innan du installerar.

Uppgifterna kontrollerades den 30 december 2026.
