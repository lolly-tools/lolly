# Lolly trên Linux

Mở lolly.tools trong Chrome, Chromium, Edge hoặc Brave rồi chọn **Install app** trên thanh địa chỉ hoặc trong menu. Lolly có cửa sổ riêng và chạy ngoại tuyến.

::: cards
- <!--i:globe--> **[Mở lolly.tools](/)** Phiên bản mới nhất.
- <!--i:download--> **[Tải một gói](#packages)** Phiên bản %download{tumbleweed}, cho openSUSE, Debian, Ubuntu, Arch và các bản phân phối khác.
:::

- <!--g:laptop--> ![Thẻ mã nguồn trên máy tính xách tay, bên cạnh đoạn mã và cài đặt](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## Bạn có thể làm gì

::: cards
- <!--i:eti-code--> **Dòng lệnh** Tạo tệp từ script bằng [dòng lệnh](/info/cli.html).
- <!--i:eti-keyboard--> **Ứng dụng terminal** Dùng Lolly trong terminal với [ứng dụng terminal](/info/tui.html).
- <!--i:eti-folder-move--> **Thả thư mục** Thả cả một thư mục vào Tài sản hoặc Dự án.
- <!--i:eti-film--> **Screen Capture** Quay một thẻ, một cửa sổ hoặc cả màn hình.
- <!--i:eti-search--> **Tìm kiếm trên máy** Khi cài bằng gói, bạn tìm được công việc của mình từ [GNOME hoặc KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## Thử ngay

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## Các gói

Các gói dành cho x86_64, trừ khi tên gói ghi arm64. Các gói vẫn ở phiên bản %download{tumbleweed} vì WebKitGTK, thành phần ứng dụng Linux cần, chưa có [WebGPU](/info/supported-environments.html).

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 có gói riêng:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Trên Leap 15.6, hãy dùng Flatpak. Gói cần bản Rust mới hơn bản có trong 15.6.
:::

::: details Debian và Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Thêm kho Lolly vào `/etc/pacman.conf`. Kho chưa được ký bằng GPG, nên dòng `SigLevel` tạo ngoại lệ cho riêng kho này.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

Sau đó cài đặt và cập nhật bằng pacman:

```bash
sudo pacman -Syu lolly-desktop-bin
```

Để tự dựng gói, hãy dùng công thức:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

Trên Hyprland và các compositor wlroots khác, bộ chọn màu và tính năng hình nền cần một backend `xdg-desktop-portal`.
:::

::: details Flatpak
Flatpak chạy trên mọi bản phân phối, kể cả Fedora và các desktop bất biến.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
Tải [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage), cấp quyền thực thi cho tệp rồi chạy tệp.
:::

<!--i:eti-info-->
## Nên biết

- Lolly chưa được kiểm tra trong trình duyệt trên Linux. Trình duyệt cần có [WebGPU](/info/supported-environments.html).
- Kho Arch cập nhật qua pacman. Các gói khác không tự cập nhật.
- Bạn có thể [kiểm tra tệp tải xuống](/info/install.html#check-a-download) trước khi cài.

Thông tin được kiểm tra ngày 30 tháng 12 năm 2026.
