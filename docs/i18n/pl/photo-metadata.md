# Usuń lokalizację ze zdjęcia

Zdjęcie może zawierać miejsce, godzinę i model telefonu. Zobacz, co jest w środku, a potem zapisz czystą kopię. Lolly odczytuje zdjęcie na Twoim urządzeniu i niczego nie wysyła.

<!--i:eti-checklist-->
## Wyczyść zdjęcie

::: steps
- <!--i:eti-upload--> **[Otwórz Verify](/#/verify)** Upuść zdjęcie na stronie.
- <!--i:eti-eye--> **Przeczytaj, co jest w środku** **Osadzone metadane** pokazują lokalizację, urządzenie i autora.
- <!--i:eti-download--> **Naciśnij Oczyszczona kopia** W nowym pliku nie ma tych danych.
:::

::: note Zdjęcie z iPhone'a
Zdjęcie HEIC nie ma jeszcze oczyszczonej kopii. Zamiast tego [przekonwertuj je na JPEG](/info/convert/heic-to-jpg/). Lokalizacja zniknie, chyba że zaznaczysz **Zachowaj lokalizację**.
:::

<!--i:eti-file-->
## Inne pliki

Verify czyści pliki JPEG, PNG, SVG i PDF oraz pliki dźwiękowe, na przykład MP3 i WAV. Dokument Word otwórz w [Prepare for sharing](/#/prepare) i wybierz, które właściwości usunąć.

W [wierszu poleceń](/info/cli-files.html) to samo robi jedno polecenie:

```bash
lolly strip-data --source=./holiday.jpg --output=./holiday-clean.jpg
```

Wysyłasz dokument z nazwiskami w tekście? [Zaczernij słowa](/t/redact).
