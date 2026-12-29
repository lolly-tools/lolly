# Lolly on Linux

Open lolly.tools in Chrome, Chromium, Edge or Brave and choose **Install app** in the address bar or the menu. Lolly gets its own window and works offline.

::: cards
- <!--i:globe--> **[Open lolly.tools](/)** The newest version.
- <!--i:download--> **[Download a package](#packages)** Version %download{tumbleweed}, for openSUSE, Debian, Ubuntu, Arch and others.
:::

- <!--g:laptop--> ![A code card on a laptop, beside the code and its settings](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## What you can do

::: cards
- <!--i:eti-code--> **Command line** Make files from a script with the [command line](/info/cli.html).
- <!--i:eti-keyboard--> **Terminal app** Use Lolly in a terminal with the [terminal app](/info/tui.html).
- <!--i:eti-folder-move--> **Drop a folder** Drop a whole folder on Assets or Projects.
- <!--i:eti-film--> **Screen Capture** Record a tab, a window or the screen.
- <!--i:eti-search--> **Desktop search** With a package, find your work from [GNOME or KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Try one now

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Packages

Packages are for x86_64 unless the name says arm64. They stay at version %download{tumbleweed} because WebKitGTK, which the Linux app needs, has no [WebGPU](/info/supported-environments.html) yet.

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 has its own package:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

On Leap 15.6, use the Flatpak. The package needs a newer Rust than 15.6 has.
:::

::: details Debian and Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Add the Lolly repository to `/etc/pacman.conf`. The repository is not GPG-signed yet, so the `SigLevel` line makes an exception for this repository only.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Then install and update with pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

To build the package yourself, use the recipe:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

On Hyprland and other wlroots compositors, the colour picker and the wallpaper feature need an `xdg-desktop-portal` backend.
:::

::: details Flatpak
The Flatpak works on any distribution, including Fedora and immutable desktops.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Download [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), make the file executable and run the file.
:::

<!--i:eti-info-->
## Good to know

- Lolly has not been checked in a browser on Linux yet. The browser needs [WebGPU](/info/supported-environments.html).
- The Arch repository updates through pacman. Other packages do not update themselves.
- You can [check a download](/info/install.html#check-a-download) before you install.

Details checked on 30 December 2026.
