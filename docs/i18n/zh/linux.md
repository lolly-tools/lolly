# Linux 上的 Lolly

在 Chrome、Chromium、Edge 或 Brave 中打开 lolly.tools，在地址栏或菜单中选择 **Install app**。Lolly 会有自己的窗口，并可离线使用。

::: cards
- <!--i:globe--> **[打开 lolly.tools](/)** 最新版本。
- <!--i:download--> **[下载软件包](#packages)** 版本 %download{tumbleweed}，适用于 openSUSE、Debian、Ubuntu、Arch 等发行版。
:::

- <!--g:laptop--> ![笔记本电脑上的代码卡片，旁边是代码及其设置](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **代码片段**

<!--i:eti-checklist-->
## 你能做什么

::: cards
- <!--i:eti-code--> **命令行** 用[命令行](/info/cli.html)从脚本生成文件。
- <!--i:eti-keyboard--> **终端应用** 用[终端应用](/info/tui.html)在终端中使用 Lolly。
- <!--i:eti-folder-move--> **拖入文件夹** 把整个文件夹拖到“素材”或“项目”中。
- <!--i:eti-film--> **屏幕捕捉** 录制标签页、窗口或整个屏幕。
- <!--i:eti-search--> **桌面搜索** 安装软件包后，可以从 [GNOME 或 KDE](/info/search.html) 查找你的作品。
:::

<!--i:eti-sparkles-->
## 现在就试一个

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## 软件包

除非名称中注明 arm64，否则软件包适用于 x86_64。它们停留在版本 %download{tumbleweed}，因为 Linux 应用所需的 WebKitGTK 目前还不支持 [WebGPU](/info/supported-environments.html)。

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 有自己的软件包：

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

在 Leap 15.6 上，请使用 Flatpak。该软件包需要的 Rust 版本比 15.6 自带的更新。
:::

::: details Debian 和 Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
把 Lolly 软件仓库添加到 `/etc/pacman.conf`。该仓库尚未进行 GPG 签名，因此 `SigLevel` 这一行只为该仓库设置例外。

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

然后用 pacman 安装和更新：

```bash
sudo pacman -Syu lolly-desktop-bin
```

要自行构建软件包，请使用这份配方：

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

在 Hyprland 和其他 wlroots 合成器上，取色器和壁纸功能需要 `xdg-desktop-portal` 后端。
:::

::: details Flatpak
Flatpak 可在任何发行版上使用，包括 Fedora 和不可变桌面。

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
下载 [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage)，将文件设为可执行，然后运行。
:::

<!--i:eti-info-->
## 注意事项

- Lolly 尚未在 Linux 的浏览器中检查过。浏览器需要支持 [WebGPU](/info/supported-environments.html)。
- Arch 仓库通过 pacman 更新。其他软件包不会自动更新。
- 安装之前，你可以先[检查下载的文件](/info/install.html#check-a-download)。

以上信息核实于 2026 年 12 月 30 日。
