# Creează un cod QR cu logoul tău

Creează un cod QR în culorile tale, cu logoul în centru. Codul deschide direct adresa ta și nu expiră niciodată. Nu ai nevoie de cont.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Creează codul

1. Deschide [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Înlocuiește adresa din **URL** cu a ta, începând cu `https://`.
3. Setează **Culoarea modulelor** și **Fundal**. Folosește o culoare închisă pe una deschisă, ca telefoanele să poată citi codul.
4. La **Logo**, alege-ți logoul în **Centre logo**.
5. La **Modules**, setează **Corecție de erori** la **Ridicată (30%)**. Codul se scanează și cu un logo deasupra.

La **Modules**, **Zonă de liniște** este marginea liberă din jurul codului. Păstrează marginea la 4 sau mai mult. **Encodes**, din **Setup**, face coduri pentru o rețea Wi-Fi, o carte de vizită sau un eveniment din calendar.

<!--i:eti-download-->
## Descarcă fișierul

Apasă **Exportă** și alege un format:

- <!--i:document--> **SVG sau PDF** pentru tipar, la orice dimensiune.
- <!--i:photos--> **PNG** pentru un ecran sau un mesaj.

<!--i:eti-user-check-->
## Testează codul

Scanează fișierul cu un telefon înainte să distribui codul. Pentru tipar, testează o copie la dimensiunea finală.

<!--i:eti-repeat-->
## Creează multe coduri

Pune câte o adresă pe fiecare rând al unei foi de calcul, iar [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) face câte un fișier pentru fiecare rând. Din [linia de comandă](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Citește un cod

Setează **Mod** la **Scan** ca să citești un cod de la cameră, dintr-o imagine sau din textul lui.
