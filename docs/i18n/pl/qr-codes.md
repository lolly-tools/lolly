# Zrób kod QR ze swoim logo

Zrób kod QR w swoich kolorach, z logo pośrodku. Kod otwiera bezpośrednio Twój adres i nigdy nie wygasa. Nie potrzebujesz konta.

::: try logo-qr guest-wifi-qr
:::

<!--i:eti-pen-->
## Utwórz kod

1. Otwórz [Lolly QR Code](/#/tool/qr-code?url=https%3A%2F%2Fexample.com).
2. Zamień adres w polu **URL** na własny, zaczynający się od `https://`.
3. Ustaw **Kolor modułu** i **Tło**. Użyj ciemnego koloru na jasnym, żeby telefony odczytały kod.
4. W sekcji **Logo** wybierz swoje logo w polu **Centre logo**.
5. W sekcji **Modules** ustaw **Korekcja błędów** na **Wysoki (30%)**. Kod da się wtedy odczytać także z logo na wierzchu.

W sekcji **Modules** opcja **Cisza wokół kodu** to pusty margines wokół kodu. Zostaw wartość 4 lub większą. Pole **Encodes** w sekcji **Setup** tworzy kody do sieci Wi-Fi, wizytówki lub wydarzenia w kalendarzu.

<!--i:eti-download-->
## Pobierz plik

Naciśnij **Eksportuj** i wybierz format:

- <!--i:document--> **SVG lub PDF** do druku, w dowolnym rozmiarze.
- <!--i:photos--> **PNG** na ekran lub do wiadomości.

<!--i:eti-user-check-->
## Sprawdź kod

Zanim udostępnisz kod, zeskanuj plik telefonem. Do druku sprawdź kopię w ostatecznym rozmiarze.

<!--i:eti-repeat-->
## Zrób wiele kodów

Wpisz każdy adres w osobnym wierszu arkusza, a [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) zrobi plik dla każdego wiersza. Z [wiersza poleceń](/info/cli.html):

```bash
lolly qr-code --url=https://example.com --logo=lolly/logo/primary --ecl=H --output=code.svg
```

<!--i:eti-camera-->
## Odczytaj kod

Ustaw **Tryb** na **Scan**, aby odczytać kod z kamery, z obrazu lub z jego tekstu.
