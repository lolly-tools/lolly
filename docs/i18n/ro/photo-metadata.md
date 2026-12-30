# Elimină locația dintr-o fotografie

O fotografie poate conține locul în care a fost făcută, ora și telefonul. Vezi ce e în ea, apoi salvează o copie curată. Lolly citește fotografia pe dispozitivul tău și nu încarcă nimic.

<!--i:eti-checklist-->
## Curăță o fotografie

::: steps
- <!--i:eti-upload--> **[Deschide Verify](/#/verify)** Trage fotografia pe pagină.
- <!--i:eti-eye--> **Citește ce conține** **Metadate încorporate** arată locația, dispozitivul și autorul.
- <!--i:eti-download--> **Apasă Cleaned copy** Fișierul nou nu mai are aceste detalii.
:::

::: note O fotografie de pe iPhone
Pentru o fotografie HEIC nu există încă o copie curățată. [Convertește-o în JPEG](/info/convert/heic-to-jpg/). Locația nu trece în fișierul nou decât dacă bifezi **Keep location**.
:::

<!--i:eti-file-->
## Alte fișiere

Verify curăță fișiere JPEG, PNG, SVG și PDF și fișiere audio precum MP3 și WAV. Pentru un document Word, deschide [Prepare for sharing](/#/prepare) și alege ce proprietăți elimini.

Din [linia de comandă](/info/cli-files.html), totul e o singură comandă:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Trimiți un document cu nume în text? [Acoperă cuvintele](/t/redact).
