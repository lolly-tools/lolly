# LinuxでLollyを使う

Chrome、Chromium、Edge、Braveのいずれかでlolly.toolsを開き、アドレスバーかメニューの**Install app**を選びます。Lollyが専用のウィンドウで開き、オフラインでも使えます。

::: cards
- <!--i:globe--> **[lolly.toolsを開く](/)** 最新バージョンです。
- <!--i:download--> **[パッケージをダウンロード](#packages)** バージョン%download{tumbleweed}。openSUSE、Debian、Ubuntu、Archなどに対応しています。
:::

- <!--g:laptop--> ![ノートパソコンに表示したコードカード。横にコードと設定がある](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## できること

::: cards
- <!--i:eti-code--> **コマンドライン** [コマンドライン](/info/cli.html)を使って、スクリプトからファイルを作れます。
- <!--i:eti-keyboard--> **ターミナルアプリ** [ターミナルアプリ](/info/tui.html)で、ターミナルの中でLollyを使えます。
- <!--i:eti-folder-move--> **フォルダをドロップ** フォルダを丸ごとアセットやプロジェクトにドロップできます。
- <!--i:eti-film--> **Screen Capture** タブ、ウィンドウ、画面を録画できます。
- <!--i:eti-search--> **デスクトップ検索** パッケージ版なら、[GNOMEやKDE](/info/search.html)から作品を探せます。
:::

<!--i:eti-sparkles-->
## 今すぐ試す

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## パッケージ

名前にarm64とないパッケージは、x86_64用です。Linuxアプリに必要なWebKitGTKがまだ[WebGPU](/info/supported-environments.html)に対応していないため、バージョン%download{tumbleweed}のままです。

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16には専用のパッケージがあります。

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Leap 15.6では、Flatpakを使ってください。パッケージには、15.6のものより新しいRustが必要です。
:::

::: details DebianとUbuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Lollyのリポジトリを`/etc/pacman.conf`に追加します。リポジトリにはまだGPG署名がないため、`SigLevel`の行でこのリポジトリだけを例外にしています。

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

続いて、pacmanでインストールと更新をします。

```bash
sudo pacman -Syu lolly-desktop-bin
```

パッケージを自分でビルドするには、次のレシピを使います。

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

Hyprlandなどのwlroots系コンポジターでは、カラーピッカーと壁紙機能に`xdg-desktop-portal`のバックエンドが必要です。
:::

::: details Flatpak
Flatpakは、Fedoraやイミュータブルなデスクトップを含む、どのディストリビューションでも動作します。

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
[`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage)をダウンロードし、実行権限を付けて実行します。
:::

<!--i:eti-info-->
## 知っておきたいこと

- Linuxのブラウザでは、まだLollyを確認していません。ブラウザには[WebGPU](/info/supported-environments.html)が必要です。
- Archのリポジトリはpacmanで更新されます。ほかのパッケージは自動では更新されません。
- インストールする前に[ダウンロードを確認](/info/install.html#check-a-download)できます。

2026年12月30日に内容を確認しました。
