# Architektura Lolly

![Ikona Lolly - duży zielono-biały lizak](/info/icon.svg)

Lolly ma jeden silnik, kilka powłok i pakiety narzędzi. Silnik rysuje każdy plik, powłoka uruchamia silnik na jednej platformie, a narzędzie to folder danych, który wczyta każda powłoka. Aby dowiedzieć się, co robi Lolly i kto z niej korzysta, przeczytaj najpierw [Jak działa Lolly](/info/how-lolly-works.html).

[`engine/README.md`](https://github.com/lolly-tools/lolly/blob/main/engine/README.md) opisuje silnik moduł po module i jest generowany z kodu. [Model zagrożeń i granice zaufania](/info/threat-model.html) opisuje tę samą architekturę jako granice zaufania i wymienia, co silnik uznaje za niezaufane.

<!--i:eti-layers-->
## Obraz całości

Na górze są narzędzia, czyli dane. Silnik pośrodku nie zależy od żadnej platformy. Powłoki na dole implementują jeden kontrakt, a katalogi dostarczają treść.

![Narzędzia dostarczają manifest, szablon i hooki do wspólnego silnika. Powłoki webowa, Tauri i terminalowa implementują most możliwości HostV1 i odczytują narzędzia oraz zasoby z katalogów.](/info/diagrams/concepts/platform-layers.svg)

Wszystko, co można opisać samymi danymi i Handlebars, należy do **silnika**. Wszystko, co dotyka DOM, systemu plików, sieci lub dowolnego API przeglądarki czy systemu operacyjnego, należy do **hosta**, czyli strony mostu należącej do powłoki. Silnik jest open source. Nic, co dotyczy jednej marki, nie trafia do silnika.

<!--i:eti-folder-shared-->
## Układ repozytorium

Lolly to jedno repozytorium. Każdy katalog poniżej jest zwykłym katalogiem, z wyjątkiem `brands/suse`: **prywatnego** podmodułu git z pakietem narzędzi i katalogiem SUSE, którego klon publicznego repozytorium nie pobiera. Profil treści (`profiles.json`) określa, które pakiety odczytuje proces budowania. Każdy proces ustala własny profil i nie ma globalnego przełącznika. [Przewodnik budowania](/info/build-guide.html) zawiera polecenie klonowania i instrukcję zatwierdzania zmian wewnątrz prywatnego pakietu.

| Katalog | Zawartość |
|---|---|
| `engine/` | Rdzeń niezależny od platformy: moduł ładowania, środowisko wykonawcze, dane wejściowe, szablony, tryb URL, jednostki i moduły formatów |
| `shells/` | Aplikacja webowa, aplikacje Tauri na komputery i urządzenia mobilne, CLI, TUI i rozszerzenie przeglądarki |
| `packages/` | Między innymi SDK dla autorów narzędzi (`@lolly-tools/core`), wspólne elementy powłoki Node i renderer dokumentacji |
| `community/` | Narzędzia niezależne od marki oraz wspólne pakiety emoji |
| `brands/` | Pakiety marek: `lolly-demo` (Lolly Demo, system projektowy używany przez lolly.tools), `lolly-start` (pusty pakiet startowy) i prywatny `suse` |
| `services/` | Opcjonalne usługi MCP, certyfikatów i Penpot oraz ich wspólny kod serwerowy |
| `schemas/` | JSON Schema dla manifestów narzędzi, wpisów zasobów i odwołań do zasobów |
| `scripts/`, `tests/`, `docs/`, `api/` | Skrypty budowania i katalogów, zestaw testów silnika, ta dokumentacja i wygenerowane pakiety serverless |

::: details Pliki silnika i powłok, które poznasz najpierw
```
engine/src/
  index.ts          public surface: loader, runtime, template, inputs, url-mode
  loader.ts         fetches and validates tool files
  runtime.ts        orchestrates one mounted tool, from load to export
  template.ts       Handlebars hydration and annotateTemplate
  inputs.ts         manifest to runtime input model
  url-mode.ts       URL to input state and back
  validate.ts       JSON Schema validation of manifests
  compose.ts        nested tool renders (composes)
  embed.ts          portable lolly.tools embed URLs
  bridge/host-v1.ts type re-export of the @lolly-tools/core contract

shells/web/src/
  main.ts           boot and routing
  bridge/           the web implementations of the host APIs
  catalog/sync.ts   boot-time catalog sync and offline cache
  views/            the gallery, tool, projects, free canvas and the other views
  pro/              Batch (#/batch)

shells/cli/         bin/lolly.ts (entry), src/run.ts (headless render), src/bridge.ts
shells/tui/         src/main.tsx (the full-screen app), src/bridge.ts
```
:::

::: note W katalogu głównym repozytorium nie ma katalogów `tools/` ani `catalog/`
`packages/node-shell/src/content-roots.ts` znajduje każde narzędzie i katalog na podstawie `profiles.json`. Rzeczywista para `tools/` i `catalog/` powstaje tylko w wyniku budowania, na przykład w `dist/`, w zawartości pakietu RPM lub w obrazie kontenera, bo przeglądarka pobiera te dwie ścieżki przez HTTP.
:::

<!--i:eti-monitor-->
## Gdzie działa Lolly

Każda aplikacja używa tego samego silnika i tych samych plików narzędzi.

- **Aplikacja webowa.** Progresywna aplikacja webowa. Działa offline, gdy jej service worker zapisze narzędzia i zasoby w pamięci podręcznej. Nie wymaga konta, a stan jest w IndexedDB na każdym urządzeniu. Jeden responsywny układ obsługuje komputer i telefon. Na telefonie sterowanie zmienia się w wysuwany panel, a opcje eksportu otwierają się z pływającego przycisku.
- **Aplikacje na komputery i urządzenia mobilne.** Pakiety Tauri tej samej aplikacji webowej, z natywnymi oknami plików, stanem w systemie plików i pełną pracą offline.
- **CLI.** `lolly <tool-id> --input=value --output=file.png` ładuje ten sam silnik w DOM bez interfejsu i zapisuje plik. To tryb URL z innym sposobem przekazywania danych. Zobacz [CLI](/info/cli.html).
- **TUI.** Pełnoekranowa aplikacja terminalowa, obsługiwana przede wszystkim z klawiatury. Korzysta z mostu CLI i przechowuje zapisane sesje na dysku: w folderze aplikacji na komputer, jeśli jest zainstalowana, a w innym razie w `~/.lolly`. Przeglądarkę bez interfejsu, o ograniczonym zakresie, uruchamia tylko wtedy, gdy wymaga tego format. Zobacz [TUI](/info/tui.html).

![Widok podzielony na komputerze: kontrolki wygenerowane z manifestu po lewej, kanwa na żywo po prawej](/t/url-shot?url=%2F%23%2Ftool%2Fchart&width=1440&height=900&dpi=192&waitMs=2200&walker=1&format=svg&filename=aud-web-split)

Przy szerokości telefonu panel kontrolek jest u góry, a podgląd wypełnia ekran.

![Audiogram na ekranie o szerokości 430px: panel kontrolek u góry, gotowa kwadratowa grafika poniżej i pływająca pigułka eksportu](/t/url-shot?url=%2F%23%2Ftool%2Faudiogram%3Faudio%3Dzzfxm%3A7%3Alofi%26title%3DField%2520notes%26subtitle%3DEpisode%252012%26style%3Dwave&width=430&height=900&dpi=192&waitMs=3200&css=%23ag-wave%7Bdisplay%3Anone!important%7D.ag-ph%7Bdisplay%3Ablock!important%7D&walker=1&format=svg&rasterDpi=110&dark=1&filename=ov2-phone-audiogram)

Aplikacja webowa zawiera też **Wsad** (`#/batch`, `shells/web/src/pro/`), czyli siatkę podobną do arkusza kalkulacyjnego, która renderuje wiele wierszy naraz w jednym lub wielu narzędziach. Zobacz [Batch i Lolly Multi-edit](/info/batch.html#make-many-versions-of-one-design). **Ustawienia → Możliwości** wymieniają wszystko, co potrafi Lolly.

![Siatka Batch z czterema tabliczkami sal, po jednej w wierszu](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D%26options&width=1240&height=540&dpi=192&waitMs=5000&walker=1&format=svg&dark=1&drive=click%3A.export-more-actions%20%3E%20summary%3Bclick%3A%5Bdata-action%3D%22open-in-batch%22%5D%3Bwait%3A4000%3Bclick%3A%5Bdata-select-row%3D%22r1%22%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-duplicate-rows%5D%3Bclick%3A%5Bdata-clear-selection%5D%3Bclick%3Atd%5Bdata-row%3D%22r2%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AH%3Bpress%3Aa%3Bpress%3Al%3Bpress%3Al%3Bpress%3ASpace%3Bpress%3AB%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r3%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AF%3Bpress%3Ao%3Bpress%3Ay%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3ATab%3Bclick%3Atd%5Bdata-row%3D%22r4%22%5D%5Bdata-col%3D%22heading%22%5D%3Bpress%3AT%3Bpress%3Ae%3Bpress%3Ar%3Bpress%3Ar%3Bpress%3Aa%3Bpress%3Ac%3Bpress%3Ae%3Bpress%3ATab%3Bclick%3A%5Bdata-pro-lens%3D%22sheet%22%5D%3Bclick%3A%23lolly-unsigned-catalog%20.close-btn&filename=ov2-batch-grid)

<!--i:eti-lock-->
## Założenia architektury

Te decyzje są ustalone. Każda inna decyzja w kodzie od nich zależy, więc zmiana którejkolwiek z nich to duże przedsięwzięcie.

### 1. Deklaratywne narzędzia z możliwością użycia kodu imperatywnego

Narzędzie to manifest (`tool.json`), szablon (`template.html`) i opcjonalny `hooks.js`. **Manifest deklaruje dane wejściowe**. Dane wejściowe nigdy nie są wywnioskowywane z tokenów Handlebars w szablonie. Większość narzędzi to sam manifest i szablon, więc mogą je tworzyć osoby niebędące programistami.

![Pasek boczny Street Map: sekcja Place otwarta na polu miasta i zapisanym widoku, pod nią pięć zwiniętych sekcji, wszystkie narysowane na podstawie manifestu](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Damsterdam&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&dark=1&filename=ov2-street-map-controls)

Narzędzia, które obliczają wartości, na przykład kodują QR lub kształtują wykresy, dodają hooki: nazwane funkcje cyklu życia, które środowisko wykonawcze wywołuje ze wstrzykniętym mostem możliwości. Hooki to kontrakt przenośności, a nie piaskownica bezpieczeństwa. Mają limit czasu. Narzędzia, których hooki na pewno nie używają globalnych obiektów strony, mają `isolate: true` i działają w Workerze. Cykl życia i limity opisują [Hooki narzędzi](/info/tool-hooks.html). [Model zagrożeń](/info/threat-model.html) wyjaśnia, co mechanizm wykonawczy na stronie ogranicza, a czego nie.

### 2. Narzędzia i zasoby to dane, a nie kod w pakiecie aplikacji

Aplikacje webowa i Tauri pobierają katalogi narzędzi i zasobów przy uruchomieniu, zapisują je w pamięci podręcznej i pracują na zapisanych danych. Nowe narzędzie lub zasób nie wymaga wydania aplikacji. Bajty zasobów mają sumy kontrolne SHA-256. `id` i `version` zasobu sterują unieważnianiem pamięci podręcznej.

### 3. Most możliwości to jedyne API widoczne dla narzędzi

Narzędzia nigdy nie korzystają z DOM poza swoim szablonem, nigdy nie wywołują bezpośrednio `fetch` i nigdy nie odczytują systemu plików. Wywołują wersjonowane metody `host.*`. Kontrakt jest zdefiniowany w `packages/core/src/host-v1.ts`, w SDK dla autorów narzędzi `@lolly-tools/core`. Zewnętrzny twórca może korzystać z SDK bez zależności od silnika. `engine/src/bridge/host-v1.ts` ponownie eksportuje jego typy.

| Wymagane API | Działanie |
|---|---|
| `host.profile` | Dane użytkownika; wstępnie wypełnia dane wejściowe przez `bindToProfile` |
| `host.assets` | Zapytania do katalogu, rozwiązywanie odwołań do zasobów i selektor hosta |
| `host.state` | Zapisywanie i wczytywanie slotów danych wejściowych: IndexedDB w aplikacji webowej, system plików w Tauri, pamięć w CLI |
| `host.clipboard` | Zapisywanie tekstu lub obrazu w schowku, z rozwiązaniami zastępczymi dla platform |
| `host.export` | Rasteryzacja lub serializacja celu renderowania oraz ścieżka przekształcania plików na urządzeniu |
| `host.log` | Przekazywanie logów z poziomami ważności do hosta |

Każde inne API jest opcjonalnym rozszerzeniem: `tokens`, `text`, `color`, `geom`, `pdf`, `compose`, `media`, `recorder` i wiele innych. `requires` w manifeście wymienia opcjonalne API, które hooki wywołują bez wcześniejszego sprawdzania. Host, któremu brakuje któregoś z nich, nie montuje narzędzia. Dostępność pozostałych hooki sprawdzają same. Kilka z nich, na przykład `recorder`, wymaga też możliwości urządzenia zadeklarowanej przez narzędzie. Wszystkie wymienia `packages/core/src/host-v1/apis.ts`, a każde z nich dokumentuje [API hosta](/info/host-api.html). Dodanie metody to wersja podrzędna. Usunięcie lub zmiana metody to wersja główna, a v1 działa dalej po wydaniu v2.

### 4. Identyfikatory zasobów są na zawsze

`lolly/logo/primary` to kontrakt. Po opublikowaniu identyfikator nigdy się nie zmienia i nigdy nie jest używany ponownie. Zmiana bajtów podnosi `version` we wpisie zasobu. Zastąpienie ustawia `deprecated: true` i opcjonalnie `replacedBy`. Istniejące odwołania zawsze są rozwiązywane, więc zapisane sesje i udostępnione linki działają przez lata.

### 5. Tryb URL jest pełnoprawnym interfejsem

Każdą daną wejściową można wyrazić jako parametr URL, więc link jest gotowym plikiem:

```
https://lolly.tools/t/quote-card?quote=Six+voices,+one+room,+no+amplification.&name=Phase&layout=type
```

![Karta z cytatem dużym drukiem: Six voices, one room, no amplification, podpisana Phase](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26full&width=1000&height=760&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&filename=aud-url-mode-qr)

Zmień parametr, a otrzymasz inny plik. Ta paleta to jeden kolor bazowy, harmonia i liczba kroków:

![Dziewięć kroków w czterech odcieniach, wszystkie z jednego koloru bazowego](/t/url-shot?url=%2F%23%2Ftool%2Fcolor-palette%3Fseed%3De0521a%26harmony%3Dtetrad-4%26steps%3D9%26full&width=1440&height=900&dpi=192&waitMs=2000&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-url-palette)

CLI buduje ze swoich argumentów ten sam stan URL i uruchamia ten sam potok, więc nie może rozejść się z aplikacją. Stan URL parsuje i serializuje `engine/src/url-mode.ts`. Zastrzeżone nazwy (`format`, `width`, `dpi`, `c2pa`, `z` i inne) nigdy nie trafiają do narzędzia. Wszystkie wymieniają [Zastrzeżone parametry URL](/info/url-parameters.html). Zasoby są przekazywane przez `id` i rozwiązywane przez `host.assets.get()`, zanim wypełni się szablon.

### 6. Przechowywanie odbywa się przez most

Aplikacja webowa używa IndexedDB, Tauri systemu plików, a CLI pamięci. Narzędzia widzą tylko `host.state.save(slot, data)` i `host.state.load(slot)`, nigdy `localStorage`. Każdy może mieć kilka nazwanych sesji w jednym narzędziu, bez konta. Ponieważ cały zapis przechodzi przez most, ten stan jest też przenośny. `shells/web/src/data-transfer.ts` eksportuje go jako jeden plik `lolly-backup`, który można zaimportować w dowolnej innej instalacji ([Przenoszenie danych](/info/data-transfer.html)). [Sync](/info/sync.html) wysyła ten sam pakiet do miejsca wybranego przez użytkownika.

### 7. Znaczniki dojrzałości określają status narzędzia

Każdy manifest ustawia `status: official | community | experimental`. Galeria sortuje według statusu. Narzędzia eksperymentalne domyślnie dodają do eksportów znak wodny: środowisko wykonawcze go włącza, chyba że wywołujący przekaże `watermark: false`. Narzędzia działające na urządzeniu są z tego zwolnione. Na tych oznaczeniach opiera się własny proces katalogowy zespołu.

### 8. Typy danych wejściowych są określone w manifeście

Dane wejściowe mają `type`: `text`, `longtext`, `number`, `boolean`, `color`, `select`, `asset`, `date`, `time`, `datetime-local`, `url`, `blocks`, `vector`, `table` lub `file`. Host renderuje kontrolkę dla każdego typu, więc narzędzia nie zawierają kodu kontrolek. Każde dane wejściowe mogą mieć `bindToProfile`. Najważniejsze są trzy typy:

- **`asset`**, z polami `filter` i `allowUpload`, łączy narzędzie z systemem zasobów. `allowUpload: false` ogranicza miejsce do zasobów z biblioteki. Pliki przesłane przez użytkownika mają ten sam typ `AssetRef` co biblioteka.
- **`blocks`** to powtarzalna grupa pól edytowana w panelu bocznym, używana między innymi przez Agenda, Wayfinding i Diagrams. Kliknięcie wyrenderowanego bloku przechodzi do jego wiersza.
- **`file`** trzyma w pamięci własny plik użytkownika dla narzędzi działających na urządzeniu, takich jak Lolly Clean i Lolly Pages, a **`vector`** łączy stały zestaw liczb w jedną kontrolkę.

### 9. Szablony nie zawierają logiki

Szablony są w Handlebars, więc mogą je pisać także osoby, które nie programują. `{{x}}` koduje znaki specjalne, a `{{{x}}}` świadomie z tego rezygnuje. Logika trafia do `hooks.js`, gdzie można ją przejrzeć. Wiele szablonów używa `{{{` do znaczników obliczonych przez hook, więc każdy hook musi zakodować to, co przekazuje. Funkcje pomocnicze to `default`, `upper`, `lower`, `eq`, `markdown`, `asset`, `framing` i `media` oraz `icsStamp`, `rfcText`, `csvCell` i `arrow` dla towarzyszących szablonów `.ics`, `.vcf` i `.csv`. Opisuje je strona [Szablony i renderowanie](/info/tool-rendering.html).

### 10. Narzędzia składają się z narzędzi

Narzędzie może osadzić render innego narzędzia bez importów między narzędziami. Kompozycję rozwiązuje silnik. Manifest może zadeklarować `composes: [{ id, tool, inputs }]` i umieścić element podrzędny przez `{{asset <id>}}`. Przenośny URL osadzania (`https://lolly.tools/tool/<id>.svg?…`) renderuje element podrzędny lokalnie; Lolly Design umieszcza w ten sposób kod QR lub wykres na żywo. Podrzędny SVG pozostaje wektorem w nadrzędnym SVG lub PDF. Elementy podrzędne są pośrednie i nigdy nie otrzymują znaków wodnych ani poświadczeń. Powłoka, która nie może wyrenderować elementu podrzędnego, pozostawia slot pusty, a element nadrzędny nadal się renderuje. Szczegóły znajdziesz w [Kompozycja i nakładki marki](/info/tool-composition.html).

<!--i:eti-scissors-->
## Z czego świadomie zrezygnowaliśmy

- **Bez dowolnego kodu JavaScript w szablonach.** Logika trafia do `hooks.js`.
- **Bez obowiązkowego serwera zasobów.** Każdy dodaje własne pliki do Zasobów w aplikacji i przekazuje pracę jako sesję: link do udostępniania zawiera dane wejściowe i ustawienia, a plik `.lolly` także przesłane pliki. Udostępniona sesja może stać się szablonem do wyboru w narzędziu. Organizacja, która chce zarządzanego katalogu, może korzystać z katalogu, zatwierdzeń i zasad Lolly Work albo prowadzić pakiet marki w git i tam przeglądać zmiany.
- **Bez narzuconej kontroli dostępu.** Otwarta aplikacja jest domyślnie publiczna. Ryzyko dla marki ograniczają oznaczenia dojrzałości i znaki wodne. Logowanie organizacji, role i zasady daje Lolly Work, gdy zespół ich potrzebuje.
- **Bez centralnej bazy danych.** Stan użytkownika zostaje na każdym urządzeniu, a opcjonalny Sync kopiuje go do wybranego miejsca, nigdy do bazy danych Lolly.
- **Bez wspólnej ścieżki kodu narzędzi i silnika.** Silnik i narzędzia społeczności są open source. Pakiet marki, na przykład prywatny `brands/suse/`, ma własne narzędzia i katalog na własnych warunkach. Żadne narzędzie nie importuje z `engine/`.

<!--i:eti-refresh-->
## Cykl życia pojedynczego renderowania

Ktoś otwiera `https://lolly.tools/t/qr-code?url=https://example.com&ecl=H`:

1. **Uruchomienie.** Aplikacja webowa otwiera IndexedDB, buduje most możliwości i synchronizuje katalogi narzędzi i zasobów, a offline ładuje je z pamięci podręcznej.
2. **Trasa.** Ścieżka wybiera widok narzędzia `qr-code`, z parametrami zapytania jako wartościami początkowymi.
3. **Ładowanie.** `loadTool` pobiera `tool.json`, sprawdza go ze schematem i pobiera szablon, style oraz hooki.
4. **Odczyt linku.** `parseUrlState` zamienia parametry na wartości wejściowe. Odwołanie do zasobu, takie jak `?logo=lolly/logo/primary`, staje się nierozwiązanym `{ id }`.
5. **Start środowiska wykonawczego.** `createRuntime(tool, host, initialValues)` buduje model danych wejściowych z danych profilu, wartości domyślnych i linku, rozwiązuje odwołania do zasobów, ładuje hooki i wywołuje `onInit`.
6. **Renderowanie.** Powłoka subskrybuje środowisko wykonawcze, rysuje kontrolki na podstawie modelu i zapisuje wypełniony szablon w `#tool-canvas`.
7. **Interakcja.** Wpisywanie wywołuje `runtime.setInput`, które stosuje ograniczenia, wywołuje `onInput`, ponownie wypełnia szablon i odrysowuje widok.
8. **Eksport.** **Pobierz** wywołuje `runtime.export(node, format)`, a `host.export` powłoki tworzy plik: raster, wektor z mechanizmu przechodzącego po DOM, PDF, dokument albo jeden z pozostałych formatów w `schemas/tool.schema.json`. Jednostki fizyczne są przeliczane osobno dla każdego formatu. Metadane i Content Credentials są osadzane tam, gdzie format je obsługuje. Narzędzia eksperymentalne dostają znak wodny od hosta, a nie od narzędzia. Etap eksportu opisują [Szablony i renderowanie](/info/tool-rendering.html) oraz [Eksport pliku](/info/exporting.html).

![Panel eksportu otwierany przez ?options: nazwa i format pliku, rozmiar oraz przyciski zapisujące plik](/t/url-shot?url=%2F%23%2Ftool%2Fquote-card%3Fquote%3DSix%2520voices%252C%2520one%2520room%252C%2520no%2520amplification.%26name%3DPhase%26layout%3Dtype%26filename%3Dphase-quote%26options&width=1440&height=900&dpi=192&waitMs=2200&cropSelector=%23tool-actions&walker=1&format=svg&dark=1&filename=aud-export-popup)

Ten sam cykl życia działa w Tauri i w CLI z DOM bez interfejsu graficznego, gdzie wynik trafia do pliku lub na stdout.

<!--i:eti-stamp-->
## Licencje

Kod, w tym `engine/`, `shells/`, `services/`, `schemas/` i generator dokumentacji, jest na licencji MPL-2.0 w jednym publicznym repozytorium, [`lolly-tools/lolly`](https://github.com/lolly-tools/lolly). Tekst dokumentacji jest na licencji CC BY-SA 4.0. Każdy pakiet marki ma własne warunki w pliku `NOTICE.md`: narzędzia społeczności są na licencji MPL-2.0, a prywatny pakiet SUSE jest własnością SUSE. Pełną informację o licencjach ma strona [O nas](/info/about.html).
