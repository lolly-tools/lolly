# Linux पर Lolly

Chrome, Chromium, Edge या Brave में lolly.tools खोलें और एड्रेस बार या मेनू में **Install app** चुनें। Lolly को अपनी विंडो मिलती है और वह ऑफ़लाइन चलता है।

::: cards
- <!--i:globe--> **[lolly.tools खोलें](/)** सबसे नया संस्करण।
- <!--i:download--> **[पैकेज डाउनलोड करें](#packages)** संस्करण %download{tumbleweed}, openSUSE, Debian, Ubuntu, Arch और अन्य के लिए।
:::

- <!--g:laptop--> ![लैपटॉप पर कोड कार्ड, कोड और उसकी सेटिंग के बगल में](/t/url-shot?url=%2F%23%2Ftool%2Fsnippet%3Flanguage%3Dbash%26fileName%3Dtickets.sh%26code%3Dwhile%2520read%2520-r%2520seat%253B%2520do%250A%2520%2520lolly%2520qr-code%2520%255C%250A%2520%2520%2520%2520--url%253D%2522https%253A%252F%252Fexample.com%252Fform%252F%2524seat%2522%2520%255C%250A%2520%2520%2520%2520--output%253D%2522tickets%252F%2524seat.svg%2522%250Adone%2520%253C%2520seats.txt%26scale%3D110%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522spearmint%2522%257D&width=1440&height=900&dpi=96&waitMs=5000&walker=1&format=svg&rasterDpi=144&dark=1&filename=dev-laptop-code) **Snippet**

<!--i:eti-checklist-->
## आप क्या कर सकते हैं

::: cards
- <!--i:eti-code--> **कमांड लाइन** [कमांड लाइन](/info/cli.html) से स्क्रिप्ट में फ़ाइलें बनाएँ।
- <!--i:eti-keyboard--> **टर्मिनल ऐप** [टर्मिनल ऐप](/info/tui.html) से Lolly को टर्मिनल में इस्तेमाल करें।
- <!--i:eti-folder-move--> **फ़ोल्डर छोड़ें** पूरा फ़ोल्डर एसेट या प्रोजेक्ट्स पर छोड़ें।
- <!--i:eti-film--> **Screen Capture** टैब, विंडो या स्क्रीन रिकॉर्ड करें।
- <!--i:eti-search--> **डेस्कटॉप खोज** पैकेज के साथ, [GNOME या KDE](/info/search.html) से अपना काम खोजें।
:::

<!--i:eti-sparkles-->
## अभी आज़माएँ

::: try code-card growth-pattern attendance-bars
:::

<!--i:eti-package-->
## पैकेज

नाम में arm64 न हो तो पैकेज x86_64 के लिए हैं। ये संस्करण %download{tumbleweed} पर ही रहते हैं, क्योंकि Linux ऐप को WebKitGTK चाहिए और उसमें अभी [WebGPU](/info/supported-environments.html) नहीं है।

::: details Tumbleweed
```bash
sudo zypper install https://lolli.li/lolly-latest.rpm
```
:::

::: details Leap
Leap 16 का अपना पैकेज है:

```bash
sudo zypper install https://lolli.li/lolly-latest-leap16.rpm
```

Leap 15.6 पर Flatpak इस्तेमाल करें। पैकेज को 15.6 में मौजूद Rust से नया Rust चाहिए।
:::

::: details Debian और Ubuntu
```bash
# amd64
curl -LO https://lolli.li/lolly-latest.deb && sudo apt install ./lolly-latest.deb
# arm64
curl -LO https://lolli.li/lolly-latest-arm64.deb && sudo apt install ./lolly-latest-arm64.deb
```
:::

::: details Arch
`/etc/pacman.conf` में Lolly रिपॉज़िटरी जोड़ें। रिपॉज़िटरी पर अभी GPG हस्ताक्षर नहीं है, इसलिए `SigLevel` पंक्ति केवल इसी रिपॉज़िटरी के लिए छूट देती है।

```ini
[lolly]
SigLevel = Optional TrustAll
Server = https://lolli.li/arch/$arch
```

फिर pacman से इंस्टॉल और अपडेट करें:

```bash
sudo pacman -Syu lolly-desktop-bin
```

पैकेज खुद बनाने के लिए रेसिपी इस्तेमाल करें:

```bash
git clone https://github.com/lolly-tools/lolly.git
cd lolly/shells/tauri-desktop/linux/arch && makepkg -si
```

Hyprland और दूसरे wlroots कंपोज़िटर पर कलर पिकर और वॉलपेपर सुविधा को `xdg-desktop-portal` बैकएंड चाहिए।
:::

::: details Flatpak
Flatpak हर डिस्ट्रिब्यूशन पर चलता है, Fedora और इम्यूटेबल डेस्कटॉप सहित।

```bash
curl -LO https://lolli.li/lolly-latest.flatpak
flatpak install --user ./lolly-latest.flatpak
flatpak run tools.lolly.Desktop
```
:::

::: details AppImage
[`lolly-latest.AppImage`](https://lolli.li/lolly-latest.AppImage) डाउनलोड करें, फ़ाइल को एक्ज़ीक्यूटेबल बनाएँ और चलाएँ।
:::

<!--i:eti-info-->
## जानने लायक़ बातें

- Lolly को अभी Linux पर ब्राउज़र में नहीं जाँचा गया है। ब्राउज़र को [WebGPU](/info/supported-environments.html) चाहिए।
- Arch रिपॉज़िटरी pacman से अपडेट होती है। बाकी पैकेज खुद अपडेट नहीं होते।
- इंस्टॉल करने से पहले आप [डाउनलोड जाँच](/info/install.html#check-a-download) सकते हैं।

जानकारी 30 दिसंबर 2026 को जाँची गई।
