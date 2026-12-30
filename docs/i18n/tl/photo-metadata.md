# Alisin ang lokasyon sa larawan

Puwedeng nasa loob ng larawan ang lugar kung saan ito kinuha, ang oras at ang phone. Tingnan kung ano ang nasa loob, pagkatapos ay mag-save ng malinis na kopya. Sa device mo binabasa ng Lolly ang larawan at wala itong ina-upload.

<!--i:eti-checklist-->
## Maglinis ng larawan

::: steps
- <!--i:eti-upload--> **[Buksan ang Verify](/#/verify)** I-drop ang larawan mo sa pahina.
- <!--i:eti-eye--> **Basahin ang nasa loob** Inililista ng **Naka-embed na metadata** ang lokasyon, device at may-akda.
- <!--i:eti-download--> **Pindutin ang Cleaned copy** Wala na sa bagong file ang mga detalyeng iyon.
:::

::: note Larawan mula sa iPhone
Wala pang malinis na kopya ang HEIC na larawan. [I-convert ito sa JPEG](/info/convert/heic-to-jpg/) sa halip. Hindi isasama ang lokasyon maliban kung i-check mo ang **Keep location**.
:::

<!--i:eti-file-->
## Iba pang file

Nililinis ng Verify ang mga JPEG, PNG, SVG at PDF file, at mga sound file tulad ng MP3 at WAV. Para sa Word document, buksan ang [Prepare for sharing](/#/prepare) at piliin kung aling mga property ang aalisin.

Mula sa [command line](/info/cli-files.html), isang command lang ang parehong gawain:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Magpapadala ka ba ng dokumentong may mga pangalan sa text? [Itim-an ang mga salita](/t/redact).
