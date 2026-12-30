# Lolly Batch i Lolly Multi-edit

<a id="batch-and-multi-edit"></a>

**Lolly Batch** robi wiele wersji jednego projektu, na przykład plakat dla każdego miasta. **Lolly Multi-edit** wprowadza jedną zmianę, na przykład nową datę, w kilku zapisanych projektach.

::: try city-guangzhou city-dubai city-prague
:::

<a id="batch"></a>

<!--i:eti-table-->
## Tworzenie wielu wersji jednego projektu

::: steps
- <!--i:eti-image--> **Wybierz projekt.** W panelu eksportu narzędzia naciśnij **Make many versions** albo otwórz [Lolly Batch](/#/batch) i wybierz szablon.
- <!--i:eti-table--> **Wypełnij wiersze.** Wpisz dane, wklej komórki z arkusza albo naciśnij **Importuj CSV**.
- <!--i:eti-eye--> **Obejrzyj wiersz.** Naciśnij oko obok jego szablonu.
- <!--i:eti-download--> **Naciśnij Renderuj.** Wszystkie wiersze pobiorą się w jednym pliku `.zip`.
:::

![Arkusz Batch z czterema certyfikatami, w każdym wierszu jedno nazwisko](/t/url-shot?url=%2F%23%2Ftool%2Fcertificate%3FcertKind%3Dappreciation%26style%3Dmodern%26firstname%3DNadia%26lastname%3DOkafor%26awardtopic%3DStage%2520crew%252C%2520Form%2520Brisbane%26awarddate%3D2027-07-17%26presenter%3DMaya%2520Lindqvist%26presenterTitle%3DFestival%2520director%26company%3DForm%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522morning%2522%257D%26options&width=1240&height=480&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AS%3Bpress%3Aa%3Bpress%3Am%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AL%3Bpress%3Ae%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AI%3Bpress%3An%3Bpress%3Ae%3Bpress%3As%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AC%3Bpress%3Ao%3Bpress%3As%3Bpress%3At%3Bpress%3Aa%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22firstname%22%5D%3Bpress%3AT%3Bpress%3Aa%3Bpress%3Ar%3Bpress%3Ai%3Bpress%3Aq%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22lastname%22%5D%3Bpress%3AA%3Bpress%3Az%3Bpress%3Ai%3Bpress%3Az%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=use-batch-toolbar)

Do kampanii w wielu kanałach, rozmiarach i językach użyj [Content Matrix i Campaign Factory](/info/content-factory.html).

::: details Wypełnij wiersze z Excela, Arkuszy Google lub Airtable
- **Wklej** blok komórek albo zaimportuj plik `.csv` lub `.xlsx`. Import dodaje wiersze albo zastępuje cały wsad.
- **Podłącz arkusz** przez **Więcej działań**, a potem **Connect sheet**: Arkusze Google, Airtable lub skoroszyt.
- **Kolumny** pod siatką pokazują więcej pól. Przycisk **Wypełnienie** wypełnia całą kolumnę, a **Token projektowy** wiąże kolor lub rozmiar z tokenem ([Powiąż wiele dokumentów naraz](/info/token-workflows.html#link-many-documents-at-once)).
- Gdy wklejasz do komórki z ustawieniami eksportu, Lolly pyta, które pole wypełnia każda kolumna.
:::

::: details Ustaw nazwy plików, formaty i rozmiary
**Ustawienia eksportu** obok **Renderuj** zawierają nazwę pliku ZIP, domyślny format, jednostki i DPI. Możesz tam też wyeksportować wiersze jako CSV albo wysłać je na arkusz do druku.

Otwórz **Kolumny**, aby nadać każdemu wierszowi własną szerokość, wysokość, jednostkę i DPI. Wiersz z własnym formatem, rozmiarem lub nazwą pliku nie używa ustawień domyślnych.
:::

::: details Zaznaczanie wierszy i komórek
- **Wiersze.** Zaznacz wiersz albo kliknij drugie pole wyboru z klawiszem Shift, aby zaznaczyć zakres. Górne pole wyboru zaznacza stronę, a **Select all *N* rows** dodaje pozostałe strony. Potem użyj **Apply to selected**, **Edytuj pole…**, **Duplikat**, **Usuń**, **Eksportuj zaznaczone do CSV** lub **Drukuj zaznaczone wiersze**. **Undo remove** przywraca ostatnio usunięte wiersze.
- **Komórki.** Przeciągaj, klikaj z klawiszem Shift albo używaj Shift i strzałek. **Kopiuj komórki** (Ctrl+C lub Command+C) kopiuje je do arkusza. Jedna wklejona wartość wypełnia każdą zaznaczoną komórkę.
- **Klawisze.** Enter edytuje komórkę. Shift+spacja zaznacza jej wiersz. Ctrl+A lub Command+A zaznacza wszystkie komórki na wszystkich stronach, a z pola wyboru wszystkie wiersze. Escape usuwa zaznaczenie.
:::

::: details Zapisz wsad albo otwórz folder jako wiersze
**Sesje** zapisują wszystkie wiersze siatki jako jeden wsad w Projektach. **Folders…** w tym samym menu otwiera folder z Projektów, po jednym wierszu dla każdej zapisanej pracy.
:::

::: details Użyj tych samych ustawień ponownie
Po pobraniu **Make another** w panelu eksportu ma dwie opcje. **Same settings with a different file** zachowuje ustawienia wyniku. **A different use for this piece** otwiera projekt w Batch, gdzie zmienisz jego rozmiar lub format.

Aby zapisać zestaw ustawień w Batch, zaznacz wiersze i otwórz **Więcej działań → Saved setups** albo naciśnij **Alt+Shift+R**. Zestaw zawiera wersję szablonu, format, rozmiar, jednostkę, DPI i zaznaczone ustawienia, bez treści. **Pin** trzyma do dziesięciu zestawów obok dziesięciu ostatnich.

**Apply to selected** pokazuje przed renderowaniem nazwy plików, rozmiary i próbki. Jeśli wiersz się nie uda, **Spróbuj ponownie** renderuje go jeszcze raz bez zmian. Aby użyć poprawki, edytuj wiersz i wybierz **Review corrected row**.
:::

::: details Batch czy Renderuj folder
Zapisane prace wyrenderujesz ponownie także bez siatki: zaznacz je w Projektach i wybierz **Renderuj wybór** albo wybierz **Renderuj folder** ([Znajdź coś, co zapisujesz](/info/find-your-work.html#find-something-you-saved)).
:::

### Zacznij od nagrania

Zrób z wykładu lub wywiadu karty z cytatami i audiogramy.

1. Wybierz **Więcej działań**, potem **Start from a recording** i wskaż plik audio lub wideo.
2. **Odtwórz** każdy fragment i zaznacz te, które chcesz zachować.
3. Wybierz **Quotes**, **Audiograms** albo jedno i drugie, a potem **Dodaj**. Każdy fragment stanie się wierszem.

Sprawdź nazwiska i liczby, bo rozpoznawanie mowy może je przekręcić.

::: details Rozmiar pliku, model mowy i Content Credentials
Lolly wyszukuje fragmenty na Twoim urządzeniu. Za pierwszym razem pobiera model mowy. Działają pliki do 250 MB. Strzałki przy fragmencie przesuwają jego początek i koniec o jedno słowo.

Wiersz Quote zostawia nazwisko mówcy puste, do uzupełnienia. Wiersz Audiogram ma napisy i renderuje się jako MP4, a jego klip dźwiękowy zapisuje się w Twoich zasobach.

Gdy zaznaczone jest **Content Credentials**, każdy klip i audiogram [zapisuje, z którego nagrania pochodzi](/info/exporting.html#content-credentials-c2pa). W terminalu użyj [`lolly moments`](/info/cli-files.html#find-the-moments-in-a-recording).
:::

### Warianty kolorystyczne i motywy dla każdego wiersza

Każdemu wierszowi możesz nadać własny wariant kolorystyczny albo jasny i ciemny wygląd w kolumnie `_themes` pliku CSV. Na przykład `{"":"dark","colourway":"beach"}`. Siatka nie ma jeszcze do tego kontrolki. Wiersz z zapisanej pracy zachowuje opcje, z którymi ją zapisano.

::: details Puste komórki, błędy i terminal
Pusta komórka lub `{}` używa ustawień domyślnych systemu projektowego. Komórka, której Lolly nie potrafi odczytać, trafia na listę problemów, a jej wiersz używa ustawień domyślnych.

W terminalu tę samą kolumnę odczytuje `lolly batch rows.csv --document=card.json`.

- Kolumna `theme` przyjmuje jedną nazwę, na przykład `beach` lub `dark`. Nazwa, której nie ma w systemie projektowym, zatrzymuje wsad, zanim powstanie jakikolwiek plik.
- `--theme=<name>` lub `--_themes=<json>` dotyczy każdego wiersza. Pierwszeństwo ma komórka samego wiersza.
- `--export=<format>` lub `--format=<format>` ustawia format każdego wiersza. Pierwszeństwo ma komórka `format` samego wiersza.
- `--themes` nie działa ze wsadem, bo zapisuje jeden plik dla każdego motywu.
:::

### Język dla każdego wiersza

Narzędzie z własnymi sformułowaniami, na przykład Certificate, może mieć kolumnę `language` z kodem takim jak `de`, `ja` lub `ar`. Sformułowania i data są wtedy w tym języku. Arabski i urdu czyta się od prawej do lewej. Pusta komórka używa języka aplikacji, a język bez tłumaczenia drukuje się po angielsku.

### Przetłumacz wiersze

1. Zaznacz wiersze i naciśnij **Translate**.
2. Wybierz języki. Każdy wiersz dostanie kopię dla każdego języka.
3. Otwórz **Exceptions**. Popraw wersję roboczą w arkuszu albo naciśnij **Accept**.

Chrome i Edge na komputerze piszą wersje robocze na Twoim urządzeniu, a Twój tekst nie jest nigdzie wysyłany. W innych przeglądarkach kopie zachowują oryginalny tekst do przetłumaczenia przez człowieka.

::: details Co jest tłumaczone i jak pracować z tłumaczem
Przy pierwszym użyciu języka przeglądarka go pobiera.

Linki, `{{placeholders}}`, nazwiska w polach na nazwiska i nazwy z sekcji **Writing** Twojego systemu projektowego zostają bez zmian. Tabele w wierszu i warstwy Design bez nazwanego pola zachowują oryginalny tekst.

**Exceptions** wymienia wersje robocze, których nikt nie przyjął, zmienione liczby oraz tekst ucięty lub bardzo mały. Nie znajduje tekstu, który zasłania coś innego, więc obejrzyj też podgląd.

Dla tłumacza naciśnij **Translate** jeszcze raz i wybierz **Eksportuj**. Tłumacz wypełni kolumnę tłumaczenia w pliku CSV, a **Importuj** wstawi tekst do odpowiednich wierszy.
:::

<a id="multi-edit"></a>

<a id="lolly-multi-edit"></a>

<!--i:eti-layers-->
## Wspólna edycja kilku zapisanych projektów

1. W **Projektach** zaznacz od dwóch do ośmiu zapisanych projektów i wybierz **Edytuj razem**. W Batch zaznacz wiersze i wybierz **Edit side by side**.
2. Zmień pole w sekcji **Udostępnione**. Zmieni się każdy projekt, który je ma.
3. Kliknij kartę, aby zmienić tylko ten jeden projekt.
4. Naciśnij **Zapisz wszystko** albo **Pobierz wszystko**, aby dostać jeden plik `.zip`.

Każda karta zachowuje własny wariant kolorystyczny oraz własny jasny lub ciemny wygląd.

::: details Wspólne pola, pojedyncze projekty i praca z klawiatury
- **Udostępnione** zawiera pola, które mają co najmniej dwa projekty. Dwa projekty z jednego narzędzia mają wspólne wszystkie pola.
- Każdy projekt ma własną zwiniętą kartę z pozostałymi polami, formatem, rozmiarem i przyciskiem **Pobierz**.
- Kliknij w projekcie tekst, cenę lub logo, aby przejść do jego pola. **Alt+kliknięcie** przechodzi do tego samego pola w sekcji **Udostępnione**.
- **Alt+strzałka w górę** i **Alt+strzałka w dół** przechodzą do tego samego pola w poprzednim lub następnym projekcie.
- **Filtruj pola…** zawęża wszystkie karty naraz. **Akcje pól** w sekcji **Udostępnione** wiążą token projektowy w każdym projekcie.
- **Strona** przechodzi przez projekty z kilkoma stronami. **Play / Pause** i oś czasu odtwarzają wszystkie filmy razem.
:::

::: details Ograniczenia
- Lolly Multi-edit otwiera do ośmiu projektów. Jeśli masz ich więcej, wybierz w Projektach **Edytuj jako arkusz**, aby otworzyć je jako wiersze w Batch.
- Link `#/multi` działa tylko na Twoim urządzeniu. Nie możesz go udostępnić.
- Folderów nie można otwierać w Multi-edit. Pasek wyszukiwania nie obejmuje Multi-edit.
:::

<!--i:eti-map-pin-->
## Co dalej

- [Eksport pliku](/info/exporting.html)
- [Szablony](/info/templates.html)
- [Znajdź i odzyskaj swoją pracę](/info/find-your-work.html)
