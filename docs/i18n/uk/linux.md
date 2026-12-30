# Lolly у Linux

Відкрийте lolly.tools у Chrome, Chromium, Edge або Brave і виберіть **Install app** в адресному рядку або в меню. Lolly отримає власне вікно й працюватиме офлайн.

::: cards
- <!--i:globe--> **[Відкрити lolly.tools](/)** Найновіша версія.
- <!--i:download--> **[Завантажити пакет](#packages)** Версія %download{tumbleweed}, для openSUSE, Debian, Ubuntu, Arch та інших.
:::

- <!--g:laptop--> ![Картка з кодом на ноутбуці, поруч код і його налаштування](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Що можна робити

::: cards
- <!--i:eti-code--> **Командний рядок** Створюйте файли зі скрипту через [командний рядок](/info/cli.html).
- <!--i:eti-keyboard--> **Застосунок для термінала** Користуйтеся Lolly в терміналі через [застосунок для термінала](/info/tui.html).
- <!--i:eti-folder-move--> **Перетягування папки** Перетягніть цілу папку на Ресурси або Проєкти.
- <!--i:eti-film--> **Screen Capture** Запишіть вкладку, вікно або весь екран.
- <!--i:eti-search--> **Пошук у системі** З пакетом свою роботу можна знайти з [GNOME або KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Спробуйте зараз

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Пакети

Пакети призначені для x86_64, якщо в назві не зазначено arm64. Вони залишаються на версії %download{tumbleweed}, бо WebKitGTK, потрібний застосунку для Linux, ще не має [WebGPU](/info/supported-environments.html).

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 має власний пакет:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

У Leap 15.6 скористайтеся Flatpak. Пакету потрібен новіший Rust, ніж є в 15.6.
:::

::: details Debian та Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Додайте репозиторій Lolly до `/etc/pacman.conf`. Репозиторій ще не підписано GPG, тому рядок `SigLevel` робить виняток лише для цього репозиторію.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Потім встановлюйте й оновлюйте через pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Щоб зібрати пакет самостійно, скористайтеся рецептом:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

У Hyprland та інших композиторах wlroots вибір кольору й функція шпалер потребують бекенда `xdg-desktop-portal`.
:::

::: details Flatpak
Flatpak працює в будь-якому дистрибутиві, зокрема у Fedora та незмінних (immutable) системах.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Завантажте [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), зробіть файл виконуваним і запустіть його.
:::

<!--i:eti-info-->
## Варто знати

- Ми ще не перевіряли Lolly в браузері на Linux. Браузеру потрібен [WebGPU](/info/supported-environments.html).
- Репозиторій Arch оновлюється через pacman. Інші пакети не оновлюються автоматично.
- Перед встановленням можна [перевірити завантажений файл](/info/install.html#check-a-download).

Відомості перевірено 30 грудня 2026 року.
