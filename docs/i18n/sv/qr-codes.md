# Skapa en QR-kod med din logotyp

Skapa en QR-kod i dina färger, med din logotyp i mitten. Koden öppnar din adress direkt och slutar aldrig att gälla. Du behöver inget konto.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Skapa koden

1. Öppna [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Byt ut adressen i **URL** mot din egen, med `https://` först.
3. Ställ in **Modulfärg** och **Bakgrund**. Använd en mörk färg på en ljus, så att telefoner kan läsa koden.
4. Välj din logotyp i **Centre logo** under **Logotyp**.
5. Ställ in **Felkorrigering** på **Hög (30%)** under **Modules**. Då går koden att skanna även med en logotyp ovanpå.

Under **Modules** är **Tyst zon** den tomma marginalen runt koden. Håll den på 4 eller mer. **Encodes**, under **Setup**, gör koder för ett wifi-nätverk, ett kontaktkort eller en kalenderhändelse.

<!--i:eti-download-->
## Ladda ner filen

Tryck på **Exportera** och välj ett format:

- <!--i:document--> **SVG eller PDF** för tryck, i valfri storlek.
- <!--i:photos--> **PNG** för en skärm eller ett meddelande.

<!--i:eti-user-check-->
## Testa koden

Skanna filen med en telefon innan du delar koden. För tryck testar du ett exemplar i den slutliga storleken.

<!--i:eti-repeat-->
## Skapa många koder

Lägg en adress på varje rad i ett kalkylark, så skapar [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) en fil för varje rad. Från [kommandoraden](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Läs en kod

Ställ in **Läge** på **Scan** för att läsa en kod med kameran, från en bild eller från kodens text.
