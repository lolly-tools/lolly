# Vytvoř QR kód se svým logem

Vytvoř QR kód ve svých barvách s logem uprostřed. Kód otevírá přímo tvoji adresu a nikdy nevyprší. Nepotřebuješ účet.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Vytvoř kód

1. Otevři [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Nahraď adresu v poli **URL** vlastní adresou, která začíná `https://`.
3. Nastav **Barva modulů** a **Pozadí**. Použij tmavou barvu na světlé, aby telefony kód přečetly.
4. V části **Logo** vyber své logo v poli **Centre logo**.
5. V části **Modules** nastav **Korekce chyb** na **Vysoká (30 %)**. Kód se pak načte i s logem navrchu.

V části **Modules** je **Klidová zóna**, prázdný okraj kolem kódu. Nech ho na hodnotě 4 nebo vyšší. Pole **Encodes** v části **Setup** vytvoří kód pro síť Wi-Fi, vizitku nebo událost v kalendáři.

<!--i:eti-download-->
## Stáhni soubor

Stiskni **Export** a vyber formát:

- <!--i:document--> **SVG nebo PDF** pro tisk v libovolné velikosti.
- <!--i:photos--> **PNG** pro obrazovku nebo zprávu.

<!--i:eti-user-check-->
## Vyzkoušej kód

Než kód rozešleš, načti soubor telefonem. Pro tisk vyzkoušej kopii v konečné velikosti.

<!--i:eti-repeat-->
## Vytvoř mnoho kódů

Dej každou adresu na jeden řádek tabulky a [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) vytvoří soubor pro každý řádek. Z [příkazového řádku](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Přečti kód

Nastav **Režim** na **Scan** a přečti kód z kamery, z obrázku nebo z jeho textu.
