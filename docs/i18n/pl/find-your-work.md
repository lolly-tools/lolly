# Znajdowanie i odzyskiwanie pracy

Lolly przechowuje Twoją pracę w przeglądarce lub aplikacji, w której powstała. Znajdź swój przypadek w tabeli:

| Co się stało | Gdzie szukać |
|---|---|
| Naciśnięto **Zapisz jako** lub **Zapisz** | [**Projekty**](#find-something-you-saved) |
| Naciśnięto **Pobierz** | [Folder pobranych plików](#find-a-file-you-downloaded) i **Zasoby** |
| Nie zapisano, w [narzędziu, które zapisuje na bieżąco](#which-tools-save-as-you-work) | **Projekty** i [**Historia**](#go-back-to-an-earlier-version) |
| Nie zapisano, w innym narzędziu | Karta, na której powstała praca, dopóki jej nie zamkniesz |
| Usunięto w aplikacji | [**Kosz**](#get-back-something-you-deleted), przez 30 dni |

::: figure find-your-work-places
Gdzie Lolly przechowuje Twoją pracę
:::

Przy włączonym [Sync](/info/sync.html) praca jest też na Twoich innych urządzeniach.

::: details Znajdź wspólną pracę w Lolly Work (opcjonalnie)
Zaloguj się do Lolly swojej organizacji i zajrzyj do **Projekty → Projekty zespołu**. Na każdym urządzeniu zobaczysz sesje, do których masz dostęp. Logowanie nie przywraca Twojej osobistej pracy.

We [współpracy przez Lolly Work](/info/collaborate.html#collabs-through-lolly-work-optional) przed wyjściem poczekaj na **Saved to work**. Jeśli brakuje wspólnego projektu, sprawdź, czy otwarta jest właściwa przestrzeń robocza, a potem zapytaj jej operatora o dostęp. Wyczyszczenie danych przeglądarki nie usuwa kopii na serwerze organizacji.
:::

<!--i:eti-search-->
## Znajdź coś, co zapisałeś

1. Naciśnij **Start** w lewym górnym rogu narzędzia.
2. Otwórz kartę **Projekty**, na telefonie ikonę folderu.
3. Otwórz folder projektu albo wpisz coś w pasku wyszukiwania na dole ekranu.

Element ma nazwę pliku, którą mu nadasz, a bez niej nazwę narzędzia. Po otwarciu wracają wszystkie ustawienia.

Jeśli nie możesz znaleźć elementu:

- Zajrzyj do [Kosza](#get-back-something-you-deleted).
- Wyszukiwanie w folderze obejmuje ten folder i jego podfoldery. Aby przeszukać resztę, wybierz **Szukaj we wszystkich projektach…**.
- Inna przeglądarka, okno prywatne lub inne urządzenie zaczynają puste. Użyj [Sync](/info/sync.html) albo [przenieś pracę](#move-your-work-to-another-device).
- Sprawdź, które konto i która przestrzeń robocza są otwarte.

::: details Praca z Projektami

- **Foldery.** Wkładaj sesje do folderów, a foldery do folderów. Przeciągnij kafelek na folder albo wybierz **Przenieś do…**. Komunikat ma potem przycisk **Wycofaj**.
- **Opcje widoku**, przycisk z suwakami w prawym górnym rogu, mają układy **Siatka**, **Karta** i **Lista**. Sortuj według nazwy, daty dodania, ostatniej zmiany, rozmiaru, a w folderze także według narzędzia.
- **Nowy zasób** otwiera okno wyboru. Wybierz **Szablony**, aby zacząć od zapisanego szablonu.
- **Zaznacz kilka** na komputerze: zaznacz kafelki, przeciągnij wokół nich prostokąt albo klikaj z klawiszem Shift. Potem wybierz **Renderuj wybór**, **Przenieś do…**, **Nowy folder** lub **Usuń**.
- **Edytuj razem** otwiera od dwóch do ośmiu sesji obok siebie. **Edytuj jako arkusz** otwiera dowolne zaznaczenie jako wiersze w siatce wsadu.
- **Renderuj folder** eksportuje każdą sesję z folderu i jego podfolderów jako jeden plik `.zip`.
- **Menu kafelka** ma **Udostępnij link**, **Zmień nazwę**, **Duplikat** i **Przenieś do…**. Kliknij kafelek prawym przyciskiem, a na telefonie naciśnij **•••**. Link nie zawiera obrazów z Twojego urządzenia. Zobacz [Udostępnianie pracy](/info/using.html#sharing-your-work).
- **Zobacz sesje** pokazuje tylko pracę z wybranych narzędzi. Najpierw zaznacz je w galerii.

![Opcje widoku w Projektach](/t/url-shot?url=%2F%23%2Fp&width=900&height=700&dpi=192&waitMs=1400&drive=click%3A.projects-viewopts&cropSelector=.projects-viewmenu&walker=1&format=svg&dark=1&filename=misc-projects-sort)
<!--
SHOT NOTE (misc-projects-sort): trigger button confirmed as
`.filter-fab.projects-viewopts` in views/projects.ts (openViewOpts() is bound
to `.projects-viewopts` specifically) - `.projects-viewopts` alone is the
more specific hook, so that's what drives the click. The popover it opens
(`.projects-viewmenu`, also confirmed directly in openViewOpts()) is body-
appended, not nested under the Projects root, so cropSelector finds it
regardless. "By tool" only appears inside a folder - this recipe captures at
the Projects ROOT (`url=/#/p`), so if the capture pass wants "By tool"
visible too, point url= at a real folder instead: the route is a path
segment, `/#/p/<folderId>` (confirmed in main.ts's hash router - `parts[0]
=== 'p'` reads `folderId` from `parts[1]`), not a query param. Caveat: a
folder has to already EXIST in the capture profile, which a per-shot fresh
context has none of.
The popover (views/projects-view-options.ts, checked 2026-09-26) holds a
Layout pair (Grid / List) and a Sort by menu with a reverse button; the
options inside the menu (Name, Date added, Last modified, Size, By tool) are
not visible in the closed menu, so the alt does not list them.
-->

:::

<!--i:eti-refresh-->
## Jeśli zamknąłeś kartę lub opuściłeś narzędzie

- **Zamknięta karta.** Niezapisana praca znika, z wyjątkiem [narzędzi, które zapisują na bieżąco](#which-tools-save-as-you-work). Taką pracę otwórz z **Projektów**.
- **Odświeżona strona.** Twoje ustawienia wracają. W narzędziu, które nie zapisuje na bieżąco, giną obrazy i pliki z Twojego urządzenia oraz jednowierszowy tekst dłuższy niż 150 znaków.
- **Start lub przycisk wstecz w aplikacji.** Lolly pyta o niezapisane zmiany. **Save & leave** je zapisuje, a **Wyjdź mimo to** odrzuca.

::: warning Przy zamykaniu karty nikt nie pyta
Zamknięcie karty, odświeżenie strony i przycisk Wstecz w przeglądarce działają bez pytania. Zanim wyjdziesz z narzędzia, naciśnij **Zapisz jako** albo **Zapisz** w panelu eksportu.
:::

**Jeśli Wyjdź mimo to było pomyłką**, otwórz stronę **Historia**, znajdź zmiany w sekcji **Zmiany** i naciśnij **Otwórz jako kopię**. Historia przechowuje odrzucone zmiany przez 30 dni, tylko w narzędziach, które zapisują na bieżąco.

::: details Które narzędzia zapisują na bieżąco
W aplikacji webowej na bieżąco zapisuje każde narzędzie, które tworzy dokument, na przykład Lolly Design, Lolly Chart, Text i QR Code. Pierwsza zmiana dodaje pracę do **Projektów**.

Na bieżąco nie zapisują:

- narzędzia, które pracują na Twoim pliku, na przykład Redact lub Sign. Lolly nigdy nie zachowuje kopii takiego pliku.
- narzędzia do nagrywania, na przykład Record i Lolly Screen Capture
- narzędzie, w którym nie ma czego zmieniać, na przykład Countdown
- aplikacje na komputer i telefon
- każde narzędzie podczas pracy na żywo z kimś innym

Ponowne otwarcie narzędzia z ekranu głównego zaczyna nową pracę. Wcześniejszą otwórz z **Projektów**.

**3D i Lolly Darkroom** nie zachowują wczytanego do nich pliku, na przykład modelu 3D lub LUT. Zachowaj oryginał, bo narzędzie poprosi o ten plik ponownie.

**Przy włączonym Sync** praca trafia na Twoje inne urządzenia. Jej wcześniejsze wersje zostają na urządzeniu, na którym powstały.

**W dwóch kartach** zostaje ostatni zapis. Druga praca jest w Historii w sekcji **Chronione wersje robocze**, z przyciskiem **Otwórz wersję roboczą jako kopię**.
:::

::: details Kiedy trzeba zapisać ręcznie
Co zachować, podaje informacja obok kontrolek.

- **Narzędzie, które pracuje na Twoim pliku:** zapisz ustawienia i zachowaj oryginalny plik.
- **Narzędzie do nagrywania lub narzędzie pomocnicze bez opcji Zapisz:** zapisz albo pobierz wynik, zanim wyjdziesz.
- **Prywatna współpraca z zaproszenia:** masz tymczasową kopię. Zapisz własną przed końcem sesji. Dokument i jego historia zostają u osoby, która Cię zaprosiła.
:::

<!--i:eti-download-->
## Znajdź pobrany plik

Zajrzyj na listę pobranych plików w przeglądarce. Lolly nie wie, gdzie przeglądarka umieściła plik.

Jeśli żaden plik się nie pojawił, zanim wyjdziesz z narzędzia, naciśnij **Ponów pobieranie** pod **Pobierz**. W Chrome, Edge i innych przeglądarkach opartych na Chromium **Zapisz plik…** pozwala wybrać folder.

Lolly przechowuje też:

- **Kopię pliku** w **Zasobach**, w sekcji **Twoje pliki**. Przy wideo lub pliku powyżej 50 MB najpierw pyta, a pliku zip nie kopiuje. Jeśli nie chcesz kopii, wyłącz **Zapisuj moje renderowania w mojej bibliotece** w sekcji **Ustawienia → Preferencje → Twoje rendery**.
- **Ustawienia ostatnich 24 pobrań** w **Projektach**, w sekcji **Ostatnie eksporty**. Nie zawierają obrazów i plików z Twojego urządzenia.

::: details W aplikacjach na komputer i telefon

- **Komputer:** pliki trafiają do folderu **Lolly** w folderze **Pobrane**. Naciśnij **Pokaż w folderze** pod **Pobierz** albo wybierz **Open Exports Folder** w menu **Window** lub **Eksporty**. Drugi plik o tej samej nazwie zapisuje się jako „nazwa (1)”.
- **iPhone i iPad:** obrazy i filmy trafiają do aplikacji **Zdjęcia**. Każdy plik jest też w aplikacji **Pliki**, w folderze **Lolly**. Lolly może dodawać do Zdjęć, ale nie może odczytać Twojej biblioteki. Przy innych plikach lub bez zgody otwiera się arkusz udostępniania. Aby zmienić zgodę, otwórz na urządzeniu **Ustawienia → Aplikacje → Lolly → Zdjęcia**.
- **Android:** otwiera się menu udostępniania. Wybierz, gdzie ma trafić plik.

Na iPhone, iPad i Android nowy plik zastępuje wcześniejszy plik o tej samej nazwie.
:::

<!--i:eti-history-->
## Wróć do wcześniejszej wersji

W [narzędziach, które zapisują na bieżąco](#which-tools-save-as-you-work):

1. Naciśnij **Historia**, przycisk z zegarem obok **Wycofaj** i **Powtórz**. Na telefonie najpierw naciśnij **•••**.
2. Znajdź wersję po dacie i godzinie.
3. Naciśnij **Otwórz jako kopię**. Kopia jest w **Projektach**, a otwarta wcześniej praca się nie zmienia.

Aby zachować wersję, naciśnij **Name version**, wpisz nazwę i naciśnij **Keep milestone**.

W każdym narzędziu **Wycofaj** cofa do 100 ostatnich zmian, dopóki nie wyjdziesz z narzędzia lub nie odświeżysz strony. Przy włączonym Sync [**Przywróć wcześniejszą kopię**](/info/sync.html#how-sync-keeps-your-work-safe) przywraca wszystko na urządzeniu do stanu z wcześniejszego dnia.

::: details Panel Historia i strona Historia
**Panel.** W Lolly Design **Historia** jest na górnym pasku. W narzędziach bez **Wycofaj** jest obok **Start**.

- Wiersze **Automatyczny punkt kontrolny** powstają w trakcie pracy. Wiersze **Zapisana wersja** to chwile, w których praca została zapisana.
- **Chronione wersje robocze** mają Twoje ostatnie zmiany spomiędzy punktów kontrolnych.
- **Lolly Compare** i **Sprawdź zasoby** pomagają wybrać wersję.
- **Cała historia na tym urządzeniu** pokazuje wszystkie prace.

**Strona.** W aplikacji webowej naciśnij przycisk z zegarem w prawym górnym rogu ekranu głównego albo otwórz `#/history`.

- **Ostatnie** pokazuje Twoje prace, z przyciskiem **Wznów**.
- **Zmiany** mają punkty kontrolne, pobrania i wyniki z Convert. Pobranie ma przycisk **Reopen settings**.
- **Milestones** pokazuje nazwane wersje.

W aplikacjach na komputer i telefon przycisk z zegarem otwiera widok **Twoja ostatnia praca** z najnowszymi zapisanymi sesjami i eksportami.

**Jak długo zostają wersje.** Lolly przechowuje jeden automatyczny punkt kontrolny na minutę z ostatniej godziny, jeden na godzinę z ostatniej doby, jeden dziennie przez 30 dni, a potem jeden na tydzień. Wersje zapisane i nazwane zostają wszystkie. Usunięcie pracy przenosi jej wersje do **Kosza**.

Gdy Historia jest pełna, Lolly najpierw usuwa najstarsze automatyczne punkty kontrolne prac nieotwieranych od 30 dni. Zapis zawsze zostaje jako bieżąca praca. Jeśli nie udało się zachować go także jako wersji, Historia o tym informuje.
:::

<!--i:eti-folder-move-->
## Przenieś swoją pracę na inne urządzenie

| Cel | Czego użyć |
|---|---|
| Te same dane na wszystkich urządzeniach | [Sync](/info/sync.html) |
| Jednorazowe przeniesienie wszystkiego | **Eksportuj moje dane**, poniżej |
| Wysłanie jednej pracy lub projektu | [Plik .lolly](/info/using.html#the-lolly-file) |

1. Na starym urządzeniu otwórz **Ustawienia → Preferencje → Pamięć** i w sekcji **Przenieś na inne urządzenie** naciśnij **Eksportuj moje dane**. Powstanie jeden plik `.zip`.
2. Skopiuj plik na nowe urządzenie.
3. Na nowym urządzeniu w tym samym miejscu naciśnij **Importuj dane…**, wybierz plik i naciśnij **Importuj**.

Import niczego nie usuwa. Gdy coś jest na obu urządzeniach, zostaje późniejszy zapis. Twoje dane na nowym urządzeniu zostają, a puste pola się wypełniają.

::: details Co zawiera plik kopii zapasowej

- **Jest w pliku:** Twój profil, foldery, Kosz, szablony i ulubione, zapisane sesje, przesłane obrazy, czcionki i logotypy, kopie pobranych plików, systemy projektowe, preferencje, wyniki z Convert i historia wersji z aplikacji webowej.
- **Nie ma w pliku:** logowań, kluczy, hasła synchronizacji, listy ostatnich pobrań, plików offline i modeli AI.
- **Historia wersji** jest tylko w tym pliku, nie w Sync ani w pliku `.lolly`. Jeśli jest za duża, najstarsze automatyczne punkty kontrolne są pomijane, a eksport podaje ich liczbę.
- **Kopię Sync** też otworzysz przez **Importuj dane…**. Zaszyfrowana wymaga Twojego hasła.
- **Export my data & render everything** dodaje drugi plik zip, w którym każda zapisana sesja jest gotowym plikiem.
- **Aplikacja terminalowa** ma własny format kopii zapasowej, którego inne aplikacje nie odczytają.

Cały format opisuje [Przenoszenie danych](/info/data-transfer.html).
:::

<!--i:eti-globe-->
## Jeśli wyczyścisz dane przeglądarki

::: warning Wyczyszczenie danych tej witryny usuwa Twoją pracę
Lolly nie może jej przywrócić. Najpierw naciśnij **Eksportuj moje dane** w sekcji **Ustawienia → Preferencje → Pamięć** i zachowaj plik w innym miejscu.
:::

Znikają zapisane prace, obrazy, czcionki, systemy projektowe, historia wersji i pliki offline. Zostają pobrane pliki, plik z **Eksportuj moje dane**, kopia [Sync](/info/sync.html) i udostępnione linki.

![Pamięć w Ustawieniach, na telefonie](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=430&height=1600&dpi=192&waitMs=2400&css=.welcome-dialog%2C.personalize-nudge%2C.store-selbar%2C.profile-row-value%2C.profile-group-value%2C%23store-hero-num%2C%23store-headroom%7Bdisplay%3Anone%7D&format=svg&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&cropSelector=%23storage-section&dark=1&filename=pv-storage-clear)

**Wyczyść wszystkie moje dane** na dole sekcji Pamięć prosi o wpisanie słowa i wyłącza Sync. Potem usuwa z przeglądarki to samo, a także Twój profil, ustawienia, Kosz, wyniki z Convert i modele AI.

**Gdy brakuje miejsca**, przeglądarka może sama wyczyścić pamięć Lolly. Aby poprosić ją o zachowanie Twojej pracy, otwórz **Ustawienia → Preferencje → Dostępne offline** i naciśnij **Chroń pobrane pliki**. Jeśli widzisz tam **Protected**, przeglądarka się zgodziła. Jeśli nie, miej pod ręką świeży eksport.

Wyczyszczenie przeglądarki nie dotyczy aplikacji na komputer i telefon. Przyciski do zwalniania miejsca opisują [Ustawienia](/info/dashboard.html#storage).

::: details Gdzie aplikacje na komputer i telefon trzymają zapisane sesje
Każda zapisana sesja to jeden plik w folderze `saved-state`:

- macOS: `~/Library/Application Support/tools.lolly.Desktop/saved-state/`
- Windows: `%APPDATA%\tools.lolly.Desktop\saved-state\`
- Linux: `~/.local/share/tools.lolly.Desktop/saved-state/` lub ta sama ścieżka w `$XDG_DATA_HOME`
- iPhone, iPad i Android: własna pamięć aplikacji, której aplikacja Pliki nie pokazuje

Obrazy sesji są w `saved-state/previews/`. Przesłane obrazy i systemy projektowe są w pamięci wewnętrznej aplikacji. Aplikacja terminalowa i wiersz poleceń [odczytują ten sam folder](/info/cli-reference.html#where-saved-sessions-live).
:::

<!--i:eti-trash-->
## Odzyskaj coś, co usunąłeś

Naciśnij **Wycofaj** w komunikacie, który pojawia się po usunięciu. Później, w ciągu 30 dni:

1. Otwórz **Kosz** w **Projektach**, w **Zasoby → Twoje pliki** albo w **Ustawienia → Preferencje → Pamięć**.
2. Naciśnij **Przywróć** obok elementu. Wróci do swojego folderu.

Zapisane sesje, foldery, przesłane pliki i czcionki trafiają do Kosza, a sesja zachowuje tam historię wersji. **Usuń na zawsze** i **Opróżnij kosz** usuwają elementy nieodwracalnie.

::: warning Niektóre rzeczy znikają od razu
System projektowy, logo i Twoje zdjęcie profilowe nie trafiają do Kosza. Wiersz poleceń i aplikacja terminalowa też usuwają od razu.
:::

To, czego nie ma w Koszu, można odzyskać z pliku **Eksportuj moje dane** albo przez **Przywróć wcześniejszą kopię** w Sync.
