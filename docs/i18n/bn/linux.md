# Linux-এ Lolly

Chrome, Chromium, Edge বা Brave-এ lolly.tools খুলুন, তারপর ঠিকানার ঘর বা মেনু থেকে **Install app** বেছে নিন। Lolly নিজের উইন্ডো পায় আর অফলাইনে চলে।

::: cards
- <!--i:globe--> **[lolly.tools খুলুন](/)** সবচেয়ে নতুন সংস্করণ।
- <!--i:download--> **[প্যাকেজ ডাউনলোড করুন](#packages)** সংস্করণ %download{tumbleweed}, openSUSE, Debian, Ubuntu, Arch ও অন্যান্যের জন্য।
:::

- <!--g:laptop--> ![ল্যাপটপে একটি কোড কার্ড, পাশে কোড ও তার সেটিং](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## যা যা করতে পারেন

::: cards
- <!--i:eti-code--> **কমান্ড লাইন** [কমান্ড লাইন](/info/cli.html) দিয়ে স্ক্রিপ্ট থেকে ফাইল তৈরি করুন।
- <!--i:eti-keyboard--> **টার্মিনাল অ্যাপ** [টার্মিনাল অ্যাপ](/info/tui.html) দিয়ে টার্মিনালে Lolly ব্যবহার করুন।
- <!--i:eti-folder-move--> **ফোল্ডার ছেড়ে দিন** অ্যাসেট বা প্রজেক্টের ওপর পুরো ফোল্ডার ছেড়ে দিন।
- <!--i:eti-film--> **Screen Capture** একটি ট্যাব, উইন্ডো বা স্ক্রিন রেকর্ড করুন।
- <!--i:eti-search--> **ডেস্কটপ সার্চ** প্যাকেজ থাকলে [GNOME বা KDE](/info/search.html) থেকেই আপনার কাজ খুঁজুন।
:::

<!--i:eti-sparkles-->
## এখনই একটি চেষ্টা করুন

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## প্যাকেজ

নামে arm64 লেখা না থাকলে প্যাকেজগুলো x86_64-এর জন্য। এগুলো সংস্করণ %download{tumbleweed}-এ থেকে যায়, কারণ Linux অ্যাপের জন্য WebKitGTK লাগে আর তাতে এখনো [WebGPU](/info/supported-environments.html) নেই।

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16-এর নিজস্ব প্যাকেজ আছে:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Leap 15.6-এ Flatpak ব্যবহার করুন। প্যাকেজটির জন্য 15.6-এ থাকা Rust-এর চেয়ে নতুন Rust লাগে।
:::

::: details Debian ও Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
`/etc/pacman.conf`-এ Lolly রিপোজিটরি যোগ করুন। রিপোজিটরিতে এখনো GPG স্বাক্ষর নেই, তাই `SigLevel` লাইনটি শুধু এই রিপোজিটরির জন্য ছাড় দেয়।

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

তারপর pacman দিয়ে ইনস্টল ও আপডেট করুন:

```bash
sudo pacman -Syu lolly-desktop-bin
```

প্যাকেজটি নিজে বিল্ড করতে রেসিপিটি ব্যবহার করুন:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

Hyprland ও অন্য wlroots কম্পোজিটরে কালার পিকার ও ওয়ালপেপার সুবিধার জন্য একটি `xdg-desktop-portal` ব্যাকএন্ড লাগে।
:::

::: details Flatpak
Flatpak যেকোনো ডিস্ট্রিবিউশনে চলে, Fedora ও ইমিউটেবল ডেস্কটপসহ।

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
[`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage) ডাউনলোড করুন, ফাইলটি এক্সিকিউটেবল করুন আর চালান।
:::

<!--i:eti-info-->
## জেনে রাখুন

- Lolly এখনো Linux-এর কোনো ব্রাউজারে যাচাই করা হয়নি। ব্রাউজারে [WebGPU](/info/supported-environments.html) লাগবে।
- Arch রিপোজিটরি pacman দিয়ে আপডেট হয়। অন্য প্যাকেজ নিজে থেকে আপডেট হয় না।
- ইনস্টল করার আগে [ডাউনলোড যাচাই](/info/install.html#check-a-download) করতে পারেন।

তথ্যগুলো 30 ডিসেম্বর 2026-এ যাচাই করা হয়েছে।
