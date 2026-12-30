# Linux에서 Lolly 사용하기

Chrome, Chromium, Edge, Brave에서 lolly.tools를 열고 주소창이나 메뉴에서 **Install app**을 고르세요. Lolly가 전용 창에서 열리고 오프라인에서도 작동해요.

::: cards
- <!--i:globe--> **[lolly.tools 열기](/)** 최신 버전이에요.
- <!--i:download--> **[패키지 다운로드](#packages)** 버전 %download{tumbleweed}. openSUSE, Debian, Ubuntu, Arch 등에서 쓸 수 있어요.
:::

- <!--g:laptop--> ![노트북의 코드 카드. 옆에 코드와 설정이 있어요](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## 할 수 있는 일

::: cards
- <!--i:eti-code--> **명령줄** [명령줄](/info/cli.html)로 스크립트에서 파일을 만드세요.
- <!--i:eti-keyboard--> **터미널 앱** [터미널 앱](/info/tui.html)으로 터미널에서 Lolly를 쓰세요.
- <!--i:eti-folder-move--> **폴더 놓기** 폴더를 통째로 애셋이나 프로젝트에 끌어다 놓으세요.
- <!--i:eti-film--> **Screen Capture** 탭, 창, 화면을 녹화하세요.
- <!--i:eti-search--> **데스크톱 검색** 패키지를 설치하면 [GNOME이나 KDE](/info/search.html)에서 작업물을 찾을 수 있어요.
:::

<!--i:eti-sparkles-->
## 지금 해 보기

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## 패키지

이름에 arm64가 없는 패키지는 x86_64용이에요. Linux 앱에 필요한 WebKitGTK가 아직 [WebGPU](/info/supported-environments.html)를 지원하지 않아서 버전 %download{tumbleweed}에 머물러 있어요.

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16에는 전용 패키지가 있어요.

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Leap 15.6에서는 Flatpak을 쓰세요. 패키지에는 15.6에 있는 것보다 새로운 Rust가 필요해요.
:::

::: details Debian과 Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Lolly 저장소를 `/etc/pacman.conf`에 추가하세요. 저장소에 아직 GPG 서명이 없어서 `SigLevel` 줄이 이 저장소에만 예외를 둬요.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

그런 다음 pacman으로 설치하고 업데이트하세요.

```bash
sudo pacman -Syu lolly-desktop-bin
```

패키지를 직접 빌드하려면 이 레시피를 쓰세요.

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

Hyprland와 다른 wlroots 컴포지터에서는 색상 선택기와 배경화면 기능에 `xdg-desktop-portal` 백엔드가 필요해요.
:::

::: details Flatpak
Flatpak은 Fedora와 불변형 데스크톱을 포함해 모든 배포판에서 작동해요.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
[`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage)를 다운로드하고 실행 권한을 준 다음 실행하세요.
:::

<!--i:eti-info-->
## 알아두면 좋은 점

- Linux 브라우저에서는 아직 Lolly를 확인하지 못했어요. 브라우저에 [WebGPU](/info/supported-environments.html)가 필요해요.
- Arch 저장소는 pacman으로 업데이트돼요. 다른 패키지는 자동으로 업데이트되지 않아요.
- 설치하기 전에 [다운로드한 파일을 확인](/info/install.html#check-a-download)할 수 있어요.

2026년 12월 30일에 확인한 내용이에요.
