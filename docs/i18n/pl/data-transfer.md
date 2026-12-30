# Przenoszenie danych: pakiet `lolly-backup`

Pakiet kopii zapasowej przenosi osobistą bibliotekę, którą Lolly przechowuje na urządzeniu: wyeksportuj ją w jednej instalacji, przenieś plik (USB, AirDrop, e-mail do siebie lub udział sieciowy) i zaimportuj w innej. Eksport i import nie wymagają serwera, a urządzenie docelowe może być offline.

To specyfikacja formatu dla osób budujących powłoki, narzędzia lub skrypty do obsługi kopii zapasowych. Aby przenieść własną pracę, przeczytaj [Przenoszenie pracy na inne urządzenie](/info/find-your-work.html#move-your-work-to-another-device).

![Dwa przyciski przenoszące całą instalację: Export my data zapisuje jeden plik zip, Import data wczytuje go z powrotem](/t/url-shot?url=%2F%23%2Fsettings%3Ffocus%3Dstorage-section&width=1440&height=1800&dpi=192&waitMs=2400&css=.store-move%3Ediv%3Anth-of-type%282%29%2C.store-move%3Ep%3Alast-of-type%7Bdisplay%3Anone%7D&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dmove%5D%3Esummary&walker=1&format=svg&cropSelector=%5Bdata-store-group%3Dmove%5D&dark=1&filename=pd-transfer-controls)

::: note Zakres
Pakiet zawiera *dane użytkownika*, a nie narzędzia z katalogu. Narzędzia i zasoby z katalogu synchronizują się osobno i zakładamy, że są na urządzeniu docelowym, najwyżej w nowszej wersji. Narzędzia utworzone przez użytkownika są w `profile.json`. Import nigdy nie instaluje ani nie aktualizuje narzędzia z katalogu.
:::

<!--i:eti-badge-check-->
## Cele

- <!--i:box--> **Jeden format, każda powłoka.** Aplikacja webowa, aplikacje komputerowe i mobilne oraz przyszłe powłoki współdzielą ten sam kontener i schematy części. Opcjonalne części zależą od możliwości każdej powłoki, a nieobsługiwane części są zgłaszane. Każdy mostek funkcjonalności dostarcza własny adapter pamięci masowej.
- <!--i:shieldcheck--> **Wytrzymuje przenoszenie.** Pakiet uszkodzony lub ucięty podczas przesyłania powoduje błąd importu i nigdy nie jest przywracany częściowo.
- <!--i:clock--> **Działa dłużej niż ta wersja.** Starsza aplikacja importuje te części nowszego pakietu, które rozpoznaje. Format naruszający zgodność jest odrzucany bez zmian.
- <!--i:check--> **Bezpieczne scalanie.** Import do używanej już instalacji nigdy nie usuwa niczego, czego nie było w pakiecie.

<!--i:eti-package-->
## Kontener

Pakiet to zwykły `.zip`. Przechodzi przez każdy sposób przesyłania bez zmian, a dowolne narzędzie do rozpakowywania ZIP pozwala sprawdzić zawartość.

Pobierany plik otrzymuje nazwę od właściciela: `LollyTools-<First>-<Last>-<YYYY-MM-DD>-<n>.zip`, na przykład `LollyTools-Ada-Lovelace-2026-06-26-1.zip`. Imię i nazwisko pochodzą z profilu i są pomijane, jeśli ich nie ustawiono: brak profilu daje `LollyTools-2026-06-26-1.zip`, a samo imię daje `LollyTools-Ada-2026-06-26-1.zip`. Każda część nazwy staje się tokenem bezpiecznym dla nazwy pliku (litery i cyfry Unicode są zachowywane, spacje i interpunkcja usuwane, maksymalnie 32 znaki). `<n>` to licznik osobny dla każdego dnia i urządzenia, więc kolejne eksporty tego samego dnia nie kolidują i pozostają w kolejności. `backupFilename()` w `data-transfer.ts` tworzy nazwę. Nazwa nie zmienia zawartości ZIP.

| Ścieżka | Wymagane | Zawartość |
|---|---|---|
| `manifest.json` | tak | Identyfikator formatu, wersje, liczniki i suma integralności każdej części. Czytnik odczytuje ten plik jako pierwszy. |
| `profile.json` | gdy ustawiony | Rekord użytkownika `me`: nazwa, kontakt, odwołanie do portretu i flagi, a także foldery, Kosz, wzorce projektów, szablony i narzędzia użytkownika, ulubione, ukryte narzędzia, język i wybór emoji. Odczytywany przez `host.profile`. |
| `sessions.json` | tak | Każda zapisana sesja: slot, identyfikator i wersja narzędzia, etykieta, miniatura (data URL) i pełne dane wejściowe. Odczytywane przez `host.state`. Na urządzeniu każdy obraz jest przechowywany raz, według skrótu swoich bajtów, a kopia zapasowa zapisuje ten sam data URL co starsza wersja, więc starsza wersja odtwarza go bez zmian. |
| `assets.json` | tak | Metadane każdego przesłanego zasobu (obrazy, czcionki, tokeny marki, logo, zapisane kopie pobranych plików), każdy wskazuje swoje bajty w `assets/blobs/`. |
| `assets/blobs/<n>.<ext>` | na zasób | Surowe bajty zasobu, przechowywane bez kompresji, bo większość z nich jest już w formatach skompresowanych. Rozszerzenie ma znaczenie tylko kosmetyczne; rozstrzyga typ MIME w `assets.json`. |
| `assets/blobs/<n>.c2pa` | gdy istnieje | Wyodrębnione Content Credentials jako dokładne bajty binarne, wskazywane przez `_credentialFile` w rekordzie zasobu. To nie są klucze podpisywania urządzenia. |
| `design-systems.json` | gdy istnieje | Systemy projektowe utworzone lub dodane w tej instalacji, jako `{ active, records }`. Zobacz [Reguły importu](#import-rules). |
| `file-history.json` | opcjonalne | Wersjonowane migawki zasobów, raporty z ukończonych operacji na plikach i pełne manifesty wsadów, z własną wersją. Dostarcza je wewnętrzny adapter kopii zapasowej powłoki `fileHistory`. |
| `revision-history.json` | opcjonalne, ręczne kopie zapasowe | Stałe identyfikatory prac, zachowane punkty kontrolne, miniatury i bieżące szkice odzyskiwania. Dostarcza je `host.state.history.backup` tam, gdzie jest obsługiwane. |
| `file-history/versions/` | na migawkę | Wcześniejsze bajty zasobu i wyodrębnione Content Credentials, niezależnie od tego, czy bieżący zasób nadal istnieje. |
| `file-history/results/` | na ukończoną operację | Dokładne bajty wyniku. Oryginalny plik wybrany do konwersji nie jest przechowywany ani dołączany. |
| `prefs.json` | tak | Lokalne preferencje należące do użytkownika: `theme`, `sidebarWidth` i licznik aktywności `ct-metrics`. |
| `lolly.txt` | tak | Czytelne podsumowanie pakietu (liczniki, profil, nazwa pliku) dla każdego, kto otworzy plik zip bez Lolly. Tworzone od nowa przy każdym eksporcie i rozpoznawane przy imporcie, więc nigdy nie liczy się jako pominięta część. Jest zapisywane po mapie integralności, więc mapa nie obejmuje tego pliku. |

::: details Jak eksport zapisuje ZIP
Eksport zapisuje ZIP po jednej części (`shells/web/src/lib/zip-stream.ts`). Przesłane pliki, zapisane wyniki i zapisane wersje zasobów są odczytywane we fragmentach po 4 MiB, nigdy w całości. Zapisane wyniki i wersje są najpierw sprawdzane względem ich zapisanego SHA-256. Następnie każdy plik jest odczytywany w celu obliczenia sumy kontrolnej i skrótu integralności, a ZIP odwołuje się do pliku w jego obecnym miejscu.

Nic nie jest ponownie kodowane. Każda część zachowuje dokładne bajty i skrót, więc plik zawierający Content Credentials zachowuje bajty objęte podpisem. Dla tych samych części i czasu ZIP jest identyczny z plikiem tworzonym przez wcześniejszy mechanizm zapisu w pamięci, z wyjątkiem tego, że plik historii większy niż 16 MiB jest kompresowany fragmentami. `tests/backup-streaming.test.ts` sprawdza to względem zapisanych skrótów referencyjnych.

Dla syntetycznej biblioteki o rozmiarze 192 MiB, w pomiarach w Node, ukończenie kopii zapasowej wymagało około 125 do 150 MiB ponad rozmiar biblioteki, w porównaniu z około 850 MiB dla mechanizmu zapisu w pamięci (`node scripts/bench-backup-finalise.ts`). Import nadal wczytuje cały ZIP do pamięci.
:::

<!--i:eti-file-->
## `manifest.json`

```json
{
  "format": "lolly-backup",
  "formatVersion": 3,
  "minReader": 1,
  "app": "lolly",
  "exportedAt": "2026-06-22T09:30:00.000Z",
  "counts": { "profile": true, "sessions": 2, "userAssets": 4, "prefs": 3, "assetVersions": 1, "fileOperations": 1 },
  "integrity": {
    "profile.json": "sha256-…",
    "sessions.json": "sha256-…",
    "assets.json": "sha256-…",
    "assets/blobs/0.bin": "sha256-…",
    "file-history.json": "sha256-…",
    "file-history/versions/0.bin": "sha256-…",
    "file-history/results/0.bin": "sha256-…",
    "prefs.json": "sha256-…"
  }
}
```

| Pole | Znaczenie |
|---|---|
| `format` | Zawsze `lolly-backup`. Plik bez tego pola jest odrzucany jako „to nie jest kopia zapasowa Lolly”. |
| `formatVersion` | Układ, w którym **zapisano** ten pakiet. Zwiększany przy każdej zmianie zestawu części lub ich struktur. Czytniki **nie** uzależniają importu od tego pola. |
| `minReader` | Minimalna wersja czytnika, która może **bezpiecznie** zaimportować ten pakiet. To od tego pola czytniki uzależniają import. |
| `app` | Identyfikator aplikacji, która utworzyła pakiet, do diagnostyki. |
| `exportedAt` | Znacznik czasu ISO utworzenia pakietu. |
| `counts` | Co umieścił mechanizm zapisu, do wyświetlania i kontroli poprawności. |
| `integrity` | Opcjonalne. Mapuje każdą część poza `manifest.json` na skrót `sha256-<base64>` w stylu SRI jej **nieskompresowanych** bajtów. |

<!--i:eti-tag-->
## Zasady wersjonowania

Dwa numery wersji pozwalają rozwijać format bez porzucania starszych instalacji.

![Zmiana formatu pakietu jest albo rozszerzająca, którą starsze czytniki mogą zignorować, albo naruszająca zgodność, przy której błędny import uszkadza dane. Rozszerzająca zwiększa formatVersion i zachowuje minReader; naruszająca zgodność zwiększa formatVersion i podnosi minReader. Czytnik importuje, gdy minReader nie przekracza jego własnej wersji.](/info/diagrams/concepts/backup-version-gate.svg)

- Czytnik importuje pakiet, gdy `manifest.minReader` nie przekracza jego własnej wersji. Odmawia, z komunikatem „wymaga nowszej wersji aplikacji”, tylko wtedy, gdy pakiet żąda nowszego czytnika.
- Zmiana **rozszerzająca**, na przykład nowa opcjonalna część lub nowe opcjonalne pole manifestu, podnosi `formatVersion` i nie zmienia `minReader`. Starsze aplikacje nadal importują wszystkie części, które rozpoznają, a nierozpoznane zgłaszają jako pominięte, zamiast gubić je po cichu.
- Zmiana **łamiąca zgodność**, przy której błędny import części uszkadza dane lub opcjonalna część staje się obowiązkowa, podnosi `minReader`. Starsze aplikacje odrzucają wtedy pakiet, zamiast importować coś, z czym sobie nie poradzą.
- Jeśli przyszły pakiet ustawi `formatVersion`, ale pominie `minReader`, czytniki kierują się samym `formatVersion` i traktują zmianę jako łamiącą zgodność.

::: note Praktyczna reguła dla autorów
Jeśli każdy istniejący czytnik nadal działałby prawidłowo po zignorowaniu Twojego dodatku, zmiana jest rozszerzająca: zwiększ `formatVersion` i pozostaw `minReader`. W przeciwnym razie podnieś `minReader`.
:::

<!--i:eti-shield-check-->
## Integralność

Gdy `manifest.integrity` jest obecne, czytnik sprawdza SHA-256 każdej wymienionej części **przed zapisaniem czegokolwiek**. Niezgodność („kontrola integralności nie powiodła się”) lub brak części („niekompletne”) zatrzymuje import, więc nie dochodzi do częściowego przywrócenia. Wykrywa to uszkodzenia podczas przesyłania: ucięty transfer AirDrop, bramkę pocztową, która ponownie zakodowała załącznik, uszkodzony sektor nośnika USB.

Integralność jest obsługiwana w miarę możliwości. Jest zapisywana tylko tam, gdzie dostępne jest Web Crypto (każdy bezpieczny kontekst przeglądarki i współczesny Node), a sprawdzana tylko wtedy, gdy obecne są zarówno mapa, jak i Web Crypto. Pakiet bez mapy, na przykład sprzed wprowadzenia integralności, importuje się bez zmian: „nie można zweryfikować” nigdy nie oznacza „uszkodzone”.

Manifest nie wymienia ani siebie, ani ponownie wygenerowanego `lolly.txt`.

<!--i:eti-download-->
## Reguły importu

Import działa w jednym z dwóch trybów.

- **Merge** wykonują **Importuj dane…** i pierwsze dołączenie do synchronizacji, **Przenieś to na to urządzenie**. Dane na urządzeniu docelowym zostają, a nic poza pakietem się nie zmienia.
- **Replace** służy synchronizacji do utrzymywania zgodności urządzeń. Przejmuje z synchronizowanej kopii zapis profilu, preferencje, sesje, obrazy i wybór aktywnego systemu projektowego. Usuwa tylko to, co od ostatniej synchronizacji usunęło inne urządzenie. Przywrócenie wcześniejszej kopii najpierw zapisuje stan urządzenia, a potem dopasowuje je do tej kopii i usuwa wszystko, czego w niej nie ma. Co widzi użytkownik, opisuje [Synchronizuj swoje urządzenia](/info/sync.html).

Scalanie traktuje każdy rodzaj danych następująco:

| Dane | Już na urządzeniu docelowym | Tylko w pakiecie |
|---|---|---|
| Sesje (według slotu) i przesłane obrazy (według identyfikatora) | Zachowywana jest później zapisana kopia, więc starsza kopia zapasowa nigdy nie nadpisuje nowszej pracy. Przy równych lub nieznanych czasach zachowywana jest kopia urządzenia docelowego. | Dodawane |
| Foldery | Nazwa i folder nadrzędny z urządzenia docelowego są zachowywane, a folder otrzymuje brakujące elementy z pakietu. Sesja umieszczona w folderze na urządzeniu docelowym pozostaje w tym folderze. | Dodawane |
| Ulubione (narzędzia, zasoby katalogowe i elementy Projects) | Łączone | Dodawane |
| Szablony, szablony Projects i narzędzia użytkownika (według identyfikatora) | Zachowywany jest rekord urządzenia docelowego. | Dodawane |
| Wpisy Trash | Zachowywany jest wpis urządzenia docelowego. | Dodawane, więc element, który dało się przywrócić w dowolnej z instalacji, nadal można przywrócić. Wpis, którego folder jest ponownie używany na urządzeniu docelowym lub którego slot w Trash jest już zajęty na tym urządzeniu, jest pomijany. |
| Inne pola profilu (imię i nazwisko, dane kontaktowe, język, flagi funkcji, ukryte narzędzia i inne ustawienia) | Zachowywana jest wartość urządzenia docelowego. | Pobierane, gdy pole na urządzeniu docelowym jest puste |
| Preferencje (`prefs.json`) | Zachowywana jest wartość urządzenia docelowego. | Zapisywane tam, gdzie urządzenie docelowe ich nie ma |
| Systemy projektowe (według identyfikatora) | Rekord z pakietu zastępuje rekord urządzenia docelowego. | Dodawane. Aktywny wybór z pakietu obowiązuje tylko wtedy, gdy urządzenie docelowe nie ma własnego systemu projektowego. |
| Historia prac | Później zapisana kopia pozostaje bieżąca, a druga jest zachowywana jako chroniona wersja robocza. | Dodawane |

**Zapisane sesje automatycznie odzyskują powiązania z obrazami.** Odwołania do zasobów są zachowywane według identyfikatora. Mostek rozwiązuje je ponownie po przywróceniu obrazów, ponieważ adresy URL `blob:` nie przetrwają przeładowania.

**Zapisy historii nigdy się nie zmieniają po zapisaniu.** Ponowny import wersji zasobów i identyfikatorów operacji niczego nie dodaje, a identyfikator użyty już dla innych bajtów lub innej historii jest odrzucany, a nie nadpisywany. Ponowny import identycznego bieżącego zasobu zachowuje jego wersję, a zmieniony bieżący zasób musi mieć inną.

**Historia prac ma kilka dodatkowych reguł.** Praca, której slot na urządzeniu docelowym zajmuje inna praca, jest dodawana jako osobna, a praca, która jest tam w Koszu, w nim zostaje. Gdy identyfikator punktu kontrolnego oznacza na urządzeniu docelowym inną treść, zostaje treść tego urządzenia. Archiwum, które nie przejdzie własnych kontroli, zatrzymuje import przed jakąkolwiek zmianą profilu, sesji, zasobu lub preferencji, a powtórzony identyczny import nie zajmuje dodatkowego miejsca.

**Podsumowanie informuje, co się wydarzyło.** Każdy import zwraca `profile`, `sessions`, `userAssets`, `prefs`, `skipped` i `failedAssets`.

- `failedAssets` liczy przesłane zasoby, których nie udało się przywrócić, na przykład z powodu pełnej pamięci urządzenia.
- `skipped` liczy części zapisane przez nowszą wersję, których ta wersja nie rozpoznała. Aplikacja pokazuje ich liczbę („… · pominięto N nowszych elementów”).
- Przy historii plików podsumowanie ma też `assetVersions`, `fileOperations`, `fileBatches` i `failedHistory`. Brak miejsca lub konflikt niezmiennych identyfikatorów może spowodować częściowe przywrócenie, a aplikacja prosi wtedy o zachowanie źródłowej kopii zapasowej.
- Przy historii prac dochodzą `revisions` i `recoveryDrafts`, które liczą tylko to, co dodał ten import, oraz `added`, `kept`, `replaced`, `copies` i `hidden`, które mówią, jak scalono każdą pracę. `skippedCheckpoints` liczy punkty kontrolne, których identyfikator oznacza na urządzeniu docelowym inną treść, a `historyLeftOut` starsze punkty kontrolne i wersje robocze, które nie zmieściły się w miejscu na historię.
- Import zastępujący dodaje `removed` i `failedRemovals`.

Przywracanie nie jest jedną transakcją obejmującą magazyny profilu, sesji, zasobów i historii. Synchronizacja z chmurą **nie** aktualizuje numeru zastosowanej rewizji po częściowym lub nieobsługiwanym przywróceniu, więc kopia pozostaje dostępna do ponownej próby.

<!--i:eti-unlink-->
## Co nie jest przenoszone

- **Pamięć podręczna katalogu** (pobrane metadane i pliki zasobów, indeks narzędzi), którą urządzenie docelowe synchronizuje od nowa.
- **Narzędzia i zasoby z katalogu**, które z założenia są już na urządzeniu docelowym. Tokeny marki, czcionki i logotypy dodane przez użytkownika są jego zasobami i trafiają do pakietu.
- **Adresy `blob:` i adresy URL obiektów**, które most tworzy ponownie przy wczytywaniu.
- **Oryginały konwersji, trwające dzierżawy wykonania oraz lokalne dla urządzenia sekrety dostępu i podpisywania.** Nie są przenośną historią. Zapisany wynik to kopia. Nie oznacza to, że istnieje kopia zapasowa oryginału.
- **Licznik eksportów**, czyli dzienny licznik do nazw pobieranych plików w `localStorage` (`lolly-export-seq`). Nie ma go w `PREF_KEYS`, więc nigdy nie trafia do pakietu.

Wskaźnik zajętego miejsca pokazuje ten sam podział. Saved sessions, My images i File results & versions trafiają do pakietu. Pamięć podręczną zasobów, podglądy narzędzi i elementy przypięte offline można odbudować, więc pozostają na urządzeniu.

![Wskaźnik zajętego miejsca dzieli dane tego urządzenia na nazwane kategorie, z Saved sessions i My images liczonymi osobno od Asset cache; tutaj po nowej instalacji, gdy wszystkie kategorie są jeszcze puste](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dstorage-section&width=1440&height=1600&dpi=192&waitMs=2600&format=svg&css=%5Bdata-store-group%3Dmove%5D%2C.storage-actions%2C.store-selbar%7Bdisplay%3Anone%7D&cropSelector=.store-meter&waitSelector=%5Bdata-store-group%3Dmove%5D&drive=click%3A%5Bdata-store-group%3Dwork%5D%3Esummary%3Bclick%3A%5Bdata-store-group%3Dcaches%5D%3Esummary&walker=1&dark=1&filename=ce-storage-categories)

<!--i:eti-building-->
## Dane organizacji w Lolly Work

Ten pakiet to kopia zapasowa osobistej biblioteki urządzenia. Nie jest kopią zapasową instancji **Lolly Work**. Konta organizacji, zasady dostępu, wspólne projekty, wersje katalogu, zatwierdzenia, zadania renderowania i zapisy audytu przechowuje tamta usługa. Aby odzyskać dostęp do wspólnej pracy, połącz się ponownie i zaloguj. Import osobistego pakietu nie daje tego dostępu.

Operatorzy tworzą kopie zapasowe, przechowują i usuwają dane serwera według osobnych przewodników Lolly Work: [Kopie zapasowe i przywracanie](/info/work-operations.html#backup-and-restore) oraz [Przechowywanie i cykl życia danych w Lolly Work](/info/work-data-lifecycle.html). Wyczyszczenie lub eksport danych urządzenia nie wykonuje żadnej z tych operacji na serwerze.

<!--i:eti-monitor-->
## W różnych powłokach

`data-transfer.ts` odczytuje i zapisuje dane wyłącznie przez most udostępniający funkcje (`host.profile`, `host.state`, `host.assets`) oraz wspólne preferencje w `localStorage`. Ten sam moduł odczytuje i zapisuje wspólną strukturę pakietu w przeglądarce oraz aplikacjach komputerowych i mobilnych, korzystając z IndexedDB lub systemu plików. Opcjonalne części historii pojawiają się tylko tam, gdzie dostępny jest ich adapter. Import zgłasza nieobsługiwaną część jako pominiętą. Zestaw testów bez interfejsu graficznego sprawdza wspólne części z mostem działającym w pamięci, a transakcje historii mają też testy w rzeczywistej przeglądarce.

Dwie powłoki nie są objęte tą gwarancją:

- **Jednorazowe CLI** nie ma czego eksportować: jego stan jest w pamięci i trwa jedno wywołanie.
- **TUI** trzyma stan w `~/.lolly` (sesje, foldery, profil). Jego widok Profile zapisuje własne, prostsze archiwum: `saved-state/<slot>.json` dla każdej sesji oraz `profile.json` i `folders.json`, bez manifestu, bez `formatVersion` i `minReader` i bez mapy integralności. Czytnik tego formatu odrzuca takie archiwum jako „to nie jest kopia zapasowa Lolly”, choć nazwy są podobne (`lolly-backup-<stamp>.zip`). Brak wspólnego formatu to znana luka.

<!--i:eti-clock-->
## Jeszcze nieprzenośne

Nowe rodzaje przenośnych danych mogą dojść później jako dodatkowe części (nowy `formatVersion`, ten sam `minReader`). W ten sposób dołączane są już systemy projektowe, jako `design-systems.json` razem z ich zasobami użytkownika.

Dwie nazwy są zarezerwowane dla danych, których jeszcze nie ma w pakiecie:

- **`tokens.json`** zawierałby dokument tokenów projektowych [W3C DTCG](https://tr.designtokens.org/format/) z grupami, zestawami i motywami, czyli format, który [Penpot importuje i eksportuje](https://help.penpot.app/user-guide/design-systems/design-tokens/). Własne tokeny marki użytkownika są już w `assets.json` jako zasób `user/tokens/brand`, a tokeny systemu projektowego w jego zapisie.
- **`penpot/`** jest zarezerwowane dla wczytanego pliku Penpot lub jego części istotnej dla Lolly, udostępnionej jako narzędzie.

<!--i:eti-history-->
## Części historii

Obie części historii są opcjonalne i mają własne wersje.

::: details Historia prac (v3)
Ręczne kopie zapasowe z instalacji webowej z historią prac zawierają `revision-history.json` z własnym schematem `{ version: 1, documents, revisions, recoveries }`. Są tam zachowane identyfikatory, kanoniczne migawki danych wejściowych, oznaczenia wersji, podglądy rastrowe i osobne wersje robocze każdego autora zapisu. Historia przechowuje na urządzeniu także podglądy SVG. Nie trafiają one do archiwum, więc plik przyjmie każdy czytnik formatu. Gdy archiwum nie zawiera bieżącego obrazu sesji, obraz trafia do jej wiersza w `sessions.json` jako data URL w `thumb`, a przywrócenie oddaje go stanowi tej sesji. Wersje sprzed 1.2.2 pomijają ten wiersz, tak jak każdy wiersz zawarty w archiwum, i przywracają sesję bez obrazu. Adapter historii odczytuje bieżące sesje i ich najnowsze wersje w jednej transakcji, a `sessions.json` używa tych samych migawek dla starszych czytników.

Przywracanie sprawdza SHA-256 i liczbę bajtów danych, unikalność tożsamości, powiązania dokumentów i najnowszych rewizji, łańcuch przodków, znaczniki czasu, typy podglądów i limity, zanim zatwierdzi archiwum w jednej transakcji. Odwołania do rodziców usuniętych przy kompaktowaniu mogą nie istnieć. Istniejąca bieżąca praca nigdy nie jest zastępowana bez powiadomienia: gdy dzieło jest po obu stronach, strona, która nie pozostaje bieżąca, staje się chronioną wersją roboczą.

Archiwum ma limit 384 MiB. Limity miejsca są egzekwowane bez obcinania zachowanych punktów kontrolnych. Eksport zapisuje `revision-history.json` i `sessions.json` we fragmentach, z tymi samymi bajtami, które dałoby pojedyncze `JSON.stringify`, więc cały tekst pliku nigdy nie jest w pamięci. Plik historii, który przekroczyłby limit, jest w tym momencie porzucany i od tej chwili tylko zliczany. Archiwum powstaje wtedy od nowa bez najstarszych automatycznych punktów kontrolnych, a podsumowanie eksportu liczy je jako `checkpointsLeftOut`, albo archiwum zostaje odrzucone.

Powłoka bez tej funkcji przywraca zwykłe sesje i zgłasza część historii jako pominiętą. Historia w natywnym systemie plików pozostaje nieobsługiwana, dopóki jej adapter nie zapewni trwałych transakcji historii. Goście w prywatnej współpracy nie mają trwałej historii ani archiwum odzyskiwania.

Synchronizacja osobistych migawek pomija historię tworzenia. Zastosowanie migawki do lokalnego dokumentu z historią zachowuje jego poprzedni stan roboczy jako osobną wersję roboczą do odzyskania i unieważnia token zapisu każdego otwartego edytora. Jego niezmienne punkty kontrolne pozostają na urządzeniu. Chroni to lokalną historię podczas zastępowania migawką. Nie scala równoległych historii z różnych urządzeń.

Odwołania do dawnych zasobów są zachowywane, ale renderowanie nadal szuka zasobów w istniejącej bibliotece urządzenia docelowego. To archiwum nie gwarantuje jeszcze dokładnych bajtów dawnych zasobów ani dawnych renderów narzędzi. Bajty wersji zasobów i wyników plikowych są w osobnej części kopii zapasowej.
:::

::: details Zapisane wersje i wyniki plikowe (v2)
Opcjonalna część historii zawiera `{ version: 2, assetVersions: [...], operations: [...], batches: [...] }`, a czytniki przyjmują też wcześniejszy kształt history-v1 bez wsadów. Każda migawka podaje stały identyfikator zasobu i dokładną wersję, czas zapisu, długość w bajtach i SHA-256 w zapisie szesnastkowym oraz zapis zasobu, którego `_file` i opcjonalne `_credentialFile` wskazują części binarne. Operacje zawierają informacje o oryginalnym pliku, żądanie, raport, znaczniki czasu i opcjonalny wynik `_file`. Nie zawierają nazw magazynów danych, uchwytów OPFS ani dzierżaw wykonania. Czytniki, które znają tylko historię v1, odrzucają nową wersję przed importem, więc przynależność do wsadu nigdy nie ginie po cichu.

Manifesty wsadów zapisują przed przetwarzaniem każde wybrane źródło, także pliki, których nie odczytano, anulowane pozycje, nieudane rezerwacje miejsca na wynik i przerwaną pracę. Każda pozycja ma stały identyfikator operacji, odwołanie do źródła z jego danymi, żądaną nazwę wyniku i raport końcowy. Nieodczytane źródło ma dane zadeklarowane, a nie zmyślony skrót. Import sprawdza tożsamość pozycji i jej zgodność z dołączonym raportem operacji. Raporty Lolly Batch są dostępne także po usunięciu pojedynczych wyników, ale potwierdzenie nie oznacza, że bajty wyniku nadal istnieją.

- **Najpierw walidacja.** Każdy znany rekord historii, raport i wskazany plik jest sprawdzany przed jakimkolwiek zapisem importowanego profilu lub zasobu. Brakujące bajty i niezgodne SHA-256 powodują błąd nawet wtedy, gdy pakiet nie ma mapy integralności. Wyodrębnione poświadczenia pozostają tablicami bajtów, także przy imporcie ze starszych modułów zapisujących, które serializowały je jako obiekty z kluczami liczbowymi.
- **Praca w toku.** Trwające operacje stają się w kopii zapasowej rekordami przerwanych operacji, z raportem błędu i bez wyniku. Przywracanie nigdy nie wznawia pracy w tle ani nie importuje aktywnej dzierżawy. Ponowienie wymaga ponownego wybrania oryginalnego pliku, sprawdzanego względem zapisanego SHA-256, jeśli jest dostępny.
- **Przechowywanie.** Przywrócone wyniki zatwierdzają bajty i metadane razem w IndexedDB. Zwykłe nowe wyniki używają OPFS, gdy jest dostępny, a w przeciwnym razie IndexedDB. Import nigdy nie zastępuje istniejącej aktywnej operacji.
- **Limity kopii zapasowej.** Eksport strumieniowo zapisuje te bajty do archiwum, ale przywracanie nadal rozpakowuje całą kopię zapasową w pamięci, więc limity pozostają: **256 MiB danych historii**, **4 MiB metadanych historii**, najwyżej **100 operacji**, **100 partii** i **2000 migawek**. Eksport jawnie odrzuca zbyt dużą lub niekompletną historię i nigdy nie pomija jej bez powiadomienia. Pobierz ważne wersje i wyniki pojedynczo przed usunięciem starszych kopii lokalnych. Te limity nie są gwarancją szczytowego zużycia pamięci zmierzonego na telefonach.
- **Limity lokalne.** Lokalna historia wyników ma limit 512 MiB i 100 rekordów. Migawki zasobów mają osobny limit 512 MiB i najwyżej 20 historycznych wersji na zasób, a bajty wyodrębnionych poświadczeń wliczają się do tego limitu. Przywracanie przestrzega tych limitów i nigdy nie usuwa istniejących danych użytkownika bez powiadomienia.
- **Metadane partii.** Lokalne metadane partii mają osobny limit 4 MiB, najwyżej 100 manifestów i 20 elementów na partię. Oczekujące elementy rezerwują miejsce na metadane, z limitem raportu 32 KiB na element. To limit logiczny, a nie gwarancja miejsca na dysku w przeglądarce: rzeczywisty błąd przekroczenia limitu miejsca jest pokazywany, a raport w pamięci pozostaje dostępny do pobrania. Ponowienie elementu partii tworzy nową partię bez nadpisania starego raportu. Usunięcie rekordu partii nie usuwa bajtów poszczególnych wyników ani zasobów biblioteki.
- **Wyniki w bibliotece.** Przekonwertowane wyniki można dodać do biblioteki bez normalizacji ani ponownego kodowania, z dołączonymi skrótami źródła i wyniku oraz powiązaniem z operacją. Ponowne dodanie wykorzystuje niezmienioną kopię, a edytowana kopia nigdy nie jest nadpisywana. Obrazy rastrowe mogą rozpocząć nowy dokument Lolly Design, który używa bieżącego identyfikatora zasobu w bibliotece. Egzekwowanie przypięć do dokładnych wersji w całym środowisku wykonawczym Lolly Design i obsłudze adresów URL to osobne zadanie. Wyniki SVG, HTML, PDF i ZIP są przechowywane jako nieinterpretowane zasoby plikowe, bez nadawania im statusu zaufanej treści interaktywnej lub wektorowej.
- **Gdzie to widać.** **Convert → Recent file operations** pokazuje zajętość historii, raporty, pobrania i menedżer wersji, który znajduje też wcześniejsze wersje usuniętych zasobów biblioteki. Przywrócenie migawki tworzy nową bieżącą wersję i zachowuje wybraną migawkę. **Settings → Preferences → Storage** liczy wyniki i wersje osobno od pamięci podręcznych, które można usunąć.
- **Porządkowanie.** Jawne czyszczenie plików tymczasowych usuwa tylko bajty należące do operacji, do których nic się nie odwołuje. Bieżące rekordy chronią swoje pliki, a nowe pliki OPFS mają godzinny okres ochronny. Zapisane wyniki i migawki zasobów nie są czyszczone automatycznie.

Starsze czytniki nadal przyjmują kopertę v2 (`minReader: 1`) i przywracają części, które rozpoznają, a nieobsługiwane części historii liczą jako pominięte. Pełne odzyskanie historii wymaga powłoki z adapterem `fileHistory`, który jest wewnętrzną częścią powłoki, a nie możliwością `HostV1` dla narzędzi. Prawdziwe przywracanie między dwoma urządzeniami obejmuje lokalny test w Chromium. Odzyskiwanie w zainstalowanych aplikacjach na komputer, iOS i Androida czeka jeszcze na osobny odbiór.
:::

<!--i:eti-code-->
## Informacje referencyjne

- Moduł: `shells/web/src/data-transfer.ts` (`exportBackup`, `importBackup`, `BACKUP_FORMAT`, `BACKUP_FORMAT_VERSION`, `BACKUP_READER_VERSION`; funkcja nadająca nazwy `backupFilename()` jest wewnętrzna).
- Test kontraktu: `tests/data-transfer.test.ts`, obejmujący eksport i ponowny import, scalanie, integralność, zgodność z przyszłymi wersjami i kontrolę wersji czytnika.
- Testy kontraktu historii: `tests/file-history-backup.test.ts`, `tests/file-batch-history.test.ts` i `tests/file-result-library.test.ts`. Testy akceptacyjne w przeglądarce: `tests/file-history.browser.test.ts`, `tests/file-batch-history.browser.test.ts` i `tests/file-result-reuse.browser.test.ts`.
- Używany interfejs mostu: `host.profile`, `host.state` i `host.assets`; zobacz [Host API](/info/host-api.html).
