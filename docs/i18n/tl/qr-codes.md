# Gumawa ng QR code na may logo mo

Gumawa ng QR code sa mga kulay mo, na nasa gitna ang logo mo. Direktang binubuksan ng code ang address mo at hindi ito nag-e-expire. Hindi mo kailangan ng account.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Gawin ang code

1. Buksan ang [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Palitan ng address mo ang nasa **URL**, simula sa `https://`.
3. Itakda ang **Kulay ng module** at **Background**. Gumamit ng madilim na kulay sa maliwanag para mabasa ng mga phone ang code.
4. Sa ilalim ng **Logo**, piliin ang logo mo sa **Centre logo**.
5. Sa ilalim ng **Modules**, itakda ang **Pagwawasto ng error** sa **Mataas (30%)**. Nai-scan pa rin ang code kahit may logo sa ibabaw.

Sa ilalim ng **Modules**, ang **Tahimik na sona** ay ang blangkong margin sa paligid ng code. Panatilihin ang margin sa 4 o higit pa. Gumagawa ang **Encodes**, sa ilalim ng **Setup**, ng mga code para sa Wi-Fi network, contact card o event sa kalendaryo.

<!--i:eti-download-->
## I-download ang file

Pindutin ang **I-export** at pumili ng format:

- <!--i:document--> **SVG o PDF** para sa print, sa kahit anong laki.
- <!--i:photos--> **PNG** para sa screen o mensahe.

<!--i:eti-user-check-->
## Subukan ang code

I-scan ang file gamit ang phone bago mo ibahagi ang code. Para sa print, subukan ang isang kopya sa huling laki nito.

<!--i:eti-repeat-->
## Gumawa ng maraming code

Maglagay ng isang address sa bawat row ng spreadsheet at gagawa ang [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) ng file para sa bawat row. Mula sa [command line](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Magbasa ng code

Itakda ang **Mode** sa **Scan** para magbasa ng code mula sa camera mo, sa larawan o sa text nito.
