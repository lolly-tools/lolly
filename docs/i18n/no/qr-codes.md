# Lag en QR-kode med logoen din

Lag en QR-kode i dine farger, med logoen din i midten. Koden åpner adressen din direkte og utløper aldri. Du trenger ingen konto.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Lag koden

1. Åpne [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Bytt ut adressen i **URL** med din egen, som begynner med `https://`.
3. Velg **Modulfarge** og **Bakgrunn**. Bruk en mørk farge på en lys, slik at telefoner kan lese koden.
4. Under **Logo** velger du logoen din i **Centre logo**.
5. Under **Modules** setter du **Feilkorrigering** til **Høy (30%)**. Da kan koden skannes selv med en logo oppå.

Under **Modules** er **Stille sone** den tomme margen rundt koden. Hold margen på 4 eller mer. **Encodes**, under **Setup**, lager koder for et Wi-Fi-nett, et kontaktkort eller en kalenderhendelse.

<!--i:eti-download-->
## Last ned filen

Trykk på **Eksporter** og velg et format:

- <!--i:document--> **SVG eller PDF** til trykk, i alle størrelser.
- <!--i:photos--> **PNG** til en skjerm eller en melding.

<!--i:eti-user-check-->
## Test koden

Skann filen med en telefon før du deler koden. Skal den trykkes, tester du et eksemplar i endelig størrelse.

<!--i:eti-repeat-->
## Lag mange koder

Legg én adresse på hver rad i et regneark, så lager [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) en fil for hver rad. Fra [kommandolinjen](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Les en kode

Sett **Modus** til **Scan** for å lese en kode fra kameraet, et bilde eller teksten i den.
