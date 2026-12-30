# Lolly على Linux

افتح lolly.tools في Chrome أو Chromium أو Edge أو Brave واختر **Install app** من شريط العنوان أو القائمة. يحصل Lolly على نافذته ويعمل دون اتصال.

::: cards
- <!--i:globe--> **[افتح lolly.tools](/)** أحدث إصدار.
- <!--i:download--> **[نزل حزمة](#packages)** الإصدار %download{tumbleweed}، لأنظمة openSUSE وDebian وUbuntu وArch وغيرها.
:::

- <!--g:laptop--> ![بطاقة شيفرة على كمبيوتر محمول، بجانب الشيفرة وإعداداتها](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## ما يمكنك فعله

::: cards
- <!--i:eti-code--> **سطر الأوامر** اصنع ملفات من نص برمجي باستخدام [سطر الأوامر](/info/cli.html).
- <!--i:eti-keyboard--> **تطبيق الطرفية** استخدم Lolly في الطرفية مع [تطبيق الطرفية](/info/tui.html).
- <!--i:eti-folder-move--> **أفلت مجلدا** أفلت مجلدا كاملا على الأصول أو المشاريع.
- <!--i:eti-film--> **Screen Capture** سجل تبويبا أو نافذة أو الشاشة.
- <!--i:eti-search--> **بحث سطح المكتب** مع حزمة مثبتة، اعثر على عملك من [GNOME أو KDE](/info/search.html).
:::

<!--i:eti-sparkles-->
## جرب واحدا الآن

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## الحزم

الحزم لمعمارية x86_64 ما لم يذكر الاسم arm64. وتبقى عند الإصدار %download{tumbleweed} لأن WebKitGTK، الذي يحتاج إليه تطبيق Linux، لا يدعم [WebGPU](/info/supported-environments.html) بعد.

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
لتوزيعة Leap 16 حزمة خاصة:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

على Leap 15.6، استخدم Flatpak. تحتاج الحزمة إلى إصدار من Rust أحدث مما في 15.6.
:::

::: details Debian وUbuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
أضف مستودع Lolly إلى `/etc/pacman.conf`. لا يحمل المستودع توقيع GPG بعد، لذا يضع سطر `SigLevel` استثناء لهذا المستودع وحده.

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

ثم استخدم pacman للتثبيت والتحديث:

```bash
sudo pacman -Syu lolly-desktop-bin
```

لبناء الحزمة بنفسك، استخدم الوصفة:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

على Hyprland وغيره من مديري العرض المبنيين على wlroots، تحتاج أداة اختيار اللون وميزة الخلفية إلى واجهة خلفية من `xdg-desktop-portal`.
:::

::: details Flatpak
يعمل Flatpak على أي توزيعة، بما فيها Fedora وأسطح المكتب غير القابلة للتعديل.

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
نزل [`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage) واجعل الملف قابلا للتنفيذ ثم شغله.
:::

<!--i:eti-info-->
## من المفيد أن تعرف

- لم نفحص Lolly بعد في متصفح على Linux. يحتاج المتصفح إلى [WebGPU](/info/supported-environments.html).
- يتحدث مستودع Arch عبر pacman. أما الحزم الأخرى فلا تحدث نفسها.
- يمكنك [التحقق من الملف](/info/install.html#check-a-download) قبل التثبيت.

راجعنا هذه التفاصيل في 30 ديسمبر 2026.
