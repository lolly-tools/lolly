# 在 Linux 上使用 Lolly

用 Chrome、Chromium、Edge 或 Brave 開啟 lolly.tools，在網址列或選單中選擇**安裝應用程式**。Lolly 會有自己的視窗，也能離線使用。

::: cards
- <!--i:globe--> **[開啟 lolly.tools](/)** 最新版本。
- <!--i:download--> **[下載套件](#packages)** 版本 %download{tumbleweed}，適用於 openSUSE、Debian、Ubuntu、Arch 等發行版。
:::

- <!--g:laptop--> ![筆記型電腦上的程式碼卡片，旁邊是程式碼與設定](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **程式碼片段**

<!--i:eti-checklist-->
## 你能做什麼

::: cards
- <!--i:eti-code--> **命令列** 使用[命令列](/info/cli.html)透過指令碼製作檔案。
- <!--i:eti-keyboard--> **終端機應用程式** 使用[終端機應用程式](/info/tui.html)在終端機中操作 Lolly。
- <!--i:eti-folder-move--> **拖放資料夾** 將整個資料夾拖放到「素材」或「專案」。
- <!--i:eti-film--> **螢幕擷取** 錄製分頁、視窗或整個螢幕。
- <!--i:eti-search--> **桌面搜尋** 安裝套件後，可以從 [GNOME 或 KDE](/info/search.html) 尋找你的作品。
:::

<!--i:eti-sparkles-->
## 現在就試一個

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## 套件

除非名稱註明 arm64，否則套件適用於 x86_64。套件停留在 %download{tumbleweed} 版，因為 Linux 應用程式所需的 WebKitGTK 還不支援 [WebGPU](/info/supported-environments.html)。

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 有自己的套件：

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

在 Leap 15.6 上，請使用 Flatpak。這個套件需要的 Rust 比 15.6 提供的版本新。
:::

::: details Debian 與 Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
將 Lolly 套件庫加入 `/etc/pacman.conf`。這個套件庫尚未經過 GPG 簽署，因此 `SigLevel` 這一行只為它設定例外。

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

然後使用 pacman 安裝與更新：

```bash
sudo pacman -Syu lolly-desktop-bin
```

若要自行建置套件，請使用這份建置配方：

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

在 Hyprland 與其他 wlroots 合成器上，檢色器與桌布功能需要 `xdg-desktop-portal` 後端。
:::

::: details Flatpak
Flatpak 可在任何發行版上使用，包括 Fedora 與不可變桌面。

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
下載 [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage)，將檔案設為可執行，然後執行。
:::

<!--i:eti-info-->
## 需要知道的事

- 我們還沒有在 Linux 的瀏覽器中檢查過 Lolly。瀏覽器需要支援 [WebGPU](/info/supported-environments.html)。
- Arch 套件庫透過 pacman 更新，其他套件不會自動更新。
- 安裝之前，可以先[檢查下載檔案](/info/install.html#check-a-download)。

內容於 2026 年 12 月 30 日核對。
