# Linux پر Lolly

lolly.tools کو Chrome، Chromium، Edge یا Brave میں کھولیں اور ایڈریس بار یا مینو میں **Install app** چنیں۔ Lolly کو اپنی ونڈو ملتی ہے اور یہ آف لائن کام کرتا ہے۔

::: cards
- <!--i:globe--> **[lolly.tools کھولیں](/)** تازہ ترین ورژن۔
- <!--i:download--> **[پیکج ڈاؤن لوڈ کریں](#packages)** ورژن %download{tumbleweed}، openSUSE، Debian، Ubuntu، Arch اور دوسروں کے لیے۔
:::

- <!--g:laptop--> ![لیپ ٹاپ پر کوڈ کارڈ، کوڈ اور اس کی سیٹنگز کے ساتھ](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## آپ کیا کر سکتے ہیں

::: cards
- <!--i:eti-code--> **کمانڈ لائن** [کمانڈ لائن](/info/cli.html) سے اسکرپٹ میں فائلیں بنائیں۔
- <!--i:eti-keyboard--> **ٹرمینل ایپ** [ٹرمینل ایپ](/info/tui.html) سے Lolly کو ٹرمینل میں استعمال کریں۔
- <!--i:eti-folder-move--> **فولڈر چھوڑیں** پورا فولڈر اثاثوں یا پراجیکٹس پر چھوڑیں۔
- <!--i:eti-film--> **Screen Capture** ٹیب، ونڈو یا اسکرین ریکارڈ کریں۔
- <!--i:eti-search--> **ڈیسک ٹاپ کی تلاش** پیکج کے ساتھ، [GNOME یا KDE](/info/search.html) سے اپنا کام ڈھونڈیں۔
:::

<!--i:eti-sparkles-->
## ابھی ایک آزمائیں

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## پیکجز

پیکجز x86_64 کے لیے ہیں، جب تک نام میں arm64 نہ لکھا ہو۔ یہ ورژن %download{tumbleweed} پر رہتے ہیں، کیونکہ WebKitGTK میں، جو Linux ایپ کے لیے ضروری ہے، ابھی [WebGPU](/info/supported-environments.html) نہیں ہے۔

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 کا اپنا پیکج ہے:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Leap 15.6 پر Flatpak استعمال کریں۔ پیکج کو 15.6 میں موجود Rust سے نیا Rust چاہیے۔
:::

::: details Debian اور Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
Lolly کی ریپوزٹری `/etc/pacman.conf` میں شامل کریں۔ ریپوزٹری پر ابھی GPG دستخط نہیں ہیں، اس لیے `SigLevel` والی سطر صرف اسی ریپوزٹری کو استثنا دیتی ہے۔

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

پھر pacman سے انسٹال اور اپ ڈیٹ کریں:

```bash
sudo pacman -Syu lolly-desktop-bin
```

پیکج خود بنانے کے لیے یہ ریسیپی استعمال کریں:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

Hyprland اور دوسرے wlroots کمپوزیٹرز پر رنگ چننے والے ٹول اور وال پیپر کی سہولت کو `xdg-desktop-portal` بیک اینڈ چاہیے۔
:::

::: details Flatpak
Flatpak ہر ڈسٹری بیوشن پر چلتا ہے، بشمول Fedora اور وہ ڈیسک ٹاپ جن کا سسٹم صرف پڑھا جا سکتا ہے۔

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
[`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage) ڈاؤن لوڈ کریں، فائل کو چلنے کے قابل بنائیں اور چلائیں۔
:::

<!--i:eti-info-->
## کام کی باتیں

- Lolly کو ابھی Linux پر کسی براؤزر میں چیک نہیں کیا گیا۔ براؤزر میں [WebGPU](/info/supported-environments.html) ہونا چاہیے۔
- Arch کی ریپوزٹری pacman سے اپ ڈیٹ ہوتی ہے۔ دوسرے پیکجز خود اپ ڈیٹ نہیں ہوتے۔
- انسٹال کرنے سے پہلے آپ [ڈاؤن لوڈ کی جانچ](/info/install.html#check-a-download) کر سکتے ہیں۔

یہ تفصیلات 30 دسمبر 2026 کو چیک کی گئیں۔
