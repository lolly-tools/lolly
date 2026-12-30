# Lolly на Linux

Отвори lolly.tools в Chrome, Chromium, Edge или Brave и избери **Install app** в адресната лента или в менюто. Lolly получава собствен прозорец и работи офлайн.

::: cards
- <!--i:globe--> **[Отвори lolly.tools](/)** Най-новата версия.
- <!--i:download--> **[Изтегли пакет](#packages)** Версия %download{tumbleweed}, за openSUSE, Debian, Ubuntu, Arch и други.
:::

- <!--g:laptop--> ![Карта с код на лаптоп, до кода и настройките ѝ](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Какво можеш да правиш

::: cards
- <!--i:eti-code--> **Команден ред** Прави файлове от скрипт през [командния ред](/info/cli.html).
- <!--i:eti-keyboard--> **Приложение за терминал** Използвай Lolly в терминал с [приложението за терминал](/info/tui.html).
- <!--i:eti-folder-move--> **Пускане на папка** Пусни цяла папка върху Активи или Проекти.
- <!--i:eti-film--> **Screen Capture** Запиши раздел, прозорец или целия екран.
- <!--i:eti-search--> **Търсене в системата** С пакет можеш да намираш работата си от [GNOME или KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Опитай сега

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Пакети

Пакетите са за x86_64, освен ако в името не пише arm64. Те остават на версия %download{tumbleweed}, защото WebKitGTK, от който приложението за Linux зависи, още няма [WebGPU](/info/supported-environments.html).

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 има собствен пакет:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

На Leap 15.6 използвай Flatpak. Пакетът изисква по-нов Rust от този в 15.6.
:::

::: details Debian и Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Добави хранилището на Lolly в `/etc/pacman.conf`. Хранилището още няма GPG подпис, затова редът `SigLevel` прави изключение само за него.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

После инсталирай и обновявай с pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

За да компилираш пакета сам, използвай рецептата:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

В Hyprland и други композитори, базирани на wlroots, изборът на цвят от екрана и функцията за тапет изискват бекенд за `xdg-desktop-portal`.
:::

::: details Flatpak
Flatpak работи на всяка дистрибуция, включително Fedora и неизменяемите (immutable) системи.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Изтегли [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), направи файла изпълним и го стартирай.
:::

<!--i:eti-info-->
## Добре е да знаеш

- Още не сме проверили Lolly в браузър на Linux. Браузърът трябва да има [WebGPU](/info/supported-environments.html).
- Хранилището за Arch се обновява през pacman. Другите пакети не се обновяват сами.
- Можеш да [провериш изтегления файл](/info/install.html#check-a-download), преди да инсталираш.

Данните са проверени на 30 декември 2026 г.
