# Lolly en Linux

Abre lolly.tools en Chrome, Chromium, Edge o Brave y elige **Instalar aplicación** en la barra de direcciones o en el menú. Lolly tiene su propia ventana y funciona sin conexión.

::: cards
- <!--i:globe--> **[Abre lolly.tools](/)** La versión más reciente.
- <!--i:download--> **[Descarga un paquete](#packages)** Versión %download{tumbleweed}, para openSUSE, Debian, Ubuntu, Arch y otras.
:::

- <!--g:laptop--> ![Una tarjeta de código en un portátil, junto al código y sus ajustes](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Qué puedes hacer

::: cards
- <!--i:eti-code--> **Línea de comandos** Crea archivos desde un script con la [línea de comandos](/info/cli.html).
- <!--i:eti-keyboard--> **Aplicación de terminal** Usa Lolly en un terminal con la [aplicación de terminal](/info/tui.html).
- <!--i:eti-folder-move--> **Soltar una carpeta** Suelta una carpeta entera en Recursos o Proyectos.
- <!--i:eti-film--> **Screen Capture** Graba una pestaña, una ventana o la pantalla.
- <!--i:eti-search--> **Búsqueda del escritorio** Con un paquete, encuentra tu trabajo desde [GNOME o KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Prueba uno ahora

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Paquetes

Los paquetes son para x86_64 salvo que el nombre indique arm64. Siguen en la versión %download{tumbleweed} porque WebKitGTK, que la aplicación de Linux necesita, todavía no tiene [WebGPU](/info/supported-environments.html).

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 tiene su propio paquete:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

En Leap 15.6, usa el Flatpak. El paquete necesita una versión de Rust más nueva que la de 15.6.
:::

::: details Debian y Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Añade el repositorio de Lolly a `/etc/pacman.conf`. El repositorio todavía no está firmado con GPG, así que la línea `SigLevel` hace una excepción solo para este repositorio.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Después instala y actualiza con pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Para compilar tú el paquete, usa la receta:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

En Hyprland y otros compositores wlroots, el selector de color y la función de fondo de escritorio necesitan un backend de `xdg-desktop-portal`.
:::

::: details Flatpak
El Flatpak funciona en cualquier distribución, incluidas Fedora y las de escritorio inmutable.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Descarga [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), da permiso de ejecución al archivo y ejecútalo.
:::

<!--i:eti-info-->
## Conviene saber

- Lolly todavía no se ha comprobado en un navegador en Linux. El navegador necesita [WebGPU](/info/supported-environments.html).
- El repositorio de Arch se actualiza con pacman. Los demás paquetes no se actualizan solos.
- Puedes [comprobar una descarga](/info/install.html#check-a-download) antes de instalar.

Datos comprobados el 30 de diciembre de 2026.
