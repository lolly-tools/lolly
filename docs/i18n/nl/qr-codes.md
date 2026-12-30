# Een QR-code met je logo maken

Maak een QR-code in je eigen kleuren, met je logo in het midden. De code opent je adres rechtstreeks en verloopt nooit. Je hebt geen account nodig.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## De code maken

1. Open [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Vervang het adres bij **URL** door je eigen adres, te beginnen met `https://`.
3. Stel **Modulekleur** en **Achtergrond** in. Gebruik een donkere kleur op een lichte, zodat telefoons de code kunnen lezen.
4. Kies onder **Logo** je logo bij **Centre logo**.
5. Zet onder **Modules** de **Foutcorrectie** op **Hoog (30%)**. Zo blijft de code ook met een logo erop scanbaar.

Onder **Modules** is **Stille zone** de lege rand rond de code. Houd die op 4 of meer. **Encodes**, onder **Setup**, maakt codes voor een wifinetwerk, een contactkaart of een agenda-afspraak.

<!--i:eti-download-->
## Het bestand downloaden

Druk op **Exporteren** en kies een formaat:

- <!--i:document--> **SVG of PDF** voor drukwerk, op elk formaat.
- <!--i:photos--> **PNG** voor een scherm of een bericht.

<!--i:eti-user-check-->
## Test de code

Scan het bestand met een telefoon voordat je de code deelt. Test voor drukwerk een exemplaar op het uiteindelijke formaat.

<!--i:eti-repeat-->
## Veel codes maken

Zet in elke rij van een spreadsheet één adres, en [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) maakt voor elke rij een bestand. Vanaf de [opdrachtregel](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Een code lezen

Zet **Modus** op **Scan** om een code te lezen via je camera, uit een afbeelding of uit de tekst ervan.
