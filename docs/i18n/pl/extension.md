# Rozszerzenie przeglądarki

Strona internetowa nie może odczytać pikseli innej witryny. W przeglądarce opartej na Chromium (Chrome, Edge, Brave, Arc lub Opera, od Chrome 111) bezpłatne rozszerzenie **Lolly URL Screenshot** pozwala aplikacji internetowej Lolly robić zrzuty strony tym samym mechanizmem, którego używa aplikacja komputerowa. Po zainstalowaniu rozszerzenia:

- **[Lolly URL Screenshot](/t/url-shot)** zapisuje przygotowaną stronę jako plik;
- adres internetowy wklejony w pole obrazu może stać się zrzutem tej strony dzięki **Screenshot this page**;
- źródło **Website** w [Lolly Design System Setup](/info/brand-studio.html) może odczytać jedną stronę jako punkt wyjścia systemu projektowego.

Zatwierdzasz każde żądanie, a aplikacja komputerowa wykonuje te same zadania bez rozszerzenia.

<!--i:eti-checklist-->
## Przed instalacją

Bez rozszerzenia **Lolly URL Screenshot** nadal się otwiera i możesz ułożyć zrzut. Informacja nad kontrolkami narzędzia wyjaśnia, czego brakuje.

![Informacja w narzędziu URL Screenshot proponująca rozszerzenie, wyświetlana, gdy nie ma hosta, który mógłby wykonać zrzut do pliku](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot&width=1440&height=900&dpi=192&waitMs=2400&walker=1&format=svg&cropSelector=%23capture-hint-notice&dark=1&filename=exp-url-shot-notice)

Każda kontrolka działa bez rozszerzenia: docelowy URL, głębokość przewijania, opóźnienie na ustabilizowanie strony, marginesy kadrowania i zmiana kolorów. Tylko wykonanie zrzutu wymaga rozszerzenia.

![Kontrolki Lolly URL Screenshot z docelowym adresem URL, głębokością przewijania, opóźnieniem na ustabilizowanie strony i marginesami kadrowania, wszystkie dostępne przed zainstalowaniem rozszerzenia](/t/url-shot?url=%2F%23%2Ftool%2Furl-shot%3Furl%3Dhttps%3A%2F%2Flolly.tools%26scrollDepth%3D0.3%26waitMs%3D1200&width=1440&height=2200&dpi=192&waitMs=2400&format=svg&css=%23tool-canvas%7Bdisplay%3Anone%7D&cropSelector=%23tool-inputs&walker=1&dark=1&filename=fq-url-shot-controls)

<!--i:eti-download-->
## Instalacja

**Wczytaj je samodzielnie (dla programistów).** Kod źródłowy rozszerzenia jest w repozytorium w `shells/chrome-extension/`. Krok pakowania buduje z tego folderu pakiet produkcyjny. Ten pakiet działa z Lolly na `https://lolly.tools` i z każdym [dodanym adresem przestrzeni roboczej](#use-the-extension-with-your-own-lolly).

1. Uruchom `pnpm run pack:chrome-extension`. Pakiet zostanie zbudowany w `dist/chrome-extension/`.
2. Otwórz `chrome://extensions`.
3. Włącz **Developer mode** (w prawym górnym rogu).
4. Kliknij **Load unpacked** i wybierz folder `dist/chrome-extension/`.
5. Przeładuj kartę Lolly. Lolly wykrywa rozszerzenie podczas wczytywania strony, a komunikat „Get the extension” znika. **Lolly URL Screenshot** (w Utilities) może wtedy zapisywać zrzuty do pliku i działa w trybie Lolly Batch.

::: details Dla lokalnego serwera programistycznego lub folderu źródłowego
Dla lokalnego serwera programistycznego uruchom `pnpm run pack:chrome-extension:dev` i zamiast tego wczytaj `dist/chrome-extension-dev`. Ten pakiet akceptuje też `http://localhost:5173` i ma **Development** w nazwie.

Wczytanie samego folderu `shells/chrome-extension/` też wystarczy do zrzutów PNG. Nie ma w nim mechanizmu przechodzenia po stronie, który dodaje dopiero pakowanie. SVG z tego folderu zawiera zrzut ekranu, a nie kształty.
:::

<!--i:eti-link-->
## Używaj rozszerzenia z własną Lolly

Jeśli Twoja organizacja prowadzi własną Lolly, na przykład `https://brand.example.com`, dodaj ten adres raz. Potrzebujesz rozszerzenia w wersji 0.6.0 lub nowszej.

1. Otwórz Lolly swojej organizacji w karcie przeglądarki.
2. Kliknij przycisk **Lolly URL Screenshot** na pasku narzędzi przeglądarki. Otworzy się strona **Lolly workspaces** z wpisanym adresem.
3. Naciśnij **Add workspace**. Chrome zapyta, czy rozszerzenie może uzyskać dostęp do tej witryny. Wybierz **Allow**.
4. Odśwież kartę z Lolly.

Adres jest dokładny: `https://brand.example.com` nie obejmuje subdomeny ani innego portu. Użyj adresu `https://`. Zwykły `http://` działa tylko dla serwera na Twoim własnym komputerze, na przykład `http://localhost:8787`.

Dodanie adresu pozwala tej witrynie prosić. Każde żądanie nadal otwiera okno zatwierdzania i nadal wymaga osobnego **Approve once**. Naciśnij **Usuń** na tej samej stronie, aby adres nie mógł już prosić. Rozszerzenie traci wtedy też dostęp do tej witryny.

<!--i:eti-user-check-->
## Co się dzieje, gdy Lolly wysyła żądanie

![Karta Lolly prosi o jedną stronę, a Ty naciskasz Approve once w oknie zatwierdzania rozszerzenia. Karta w tle otwiera się, odczytuje stronę i zamyka. Następnie karta Lolly otrzymuje wynik.](/info/diagrams/concepts/extension-request.svg)

1. **Lolly prosi.** Mały skrypt pozwala Lolly wykryć rozszerzenie, więc zrzut lub odczyt strony może się zacząć bez dalszej konfiguracji.
2. **Ty zatwierdzasz.** Rozszerzenie otwiera własne okno **Approve page request**. Widać w nim witrynę, która prosi, czy chodzi o zrzut ekranu, czy o treść strony, oraz adres strony. Nic nie jest odczytywane, dopóki nie naciśniesz **Approve once**. **Anuluj** lub zamknięcie okna kończy prośbę.
3. **Chrome pyta raz na witrynę.** Gdy pierwszy raz zatwierdzasz prośbę dotyczącą danej witryny, Chrome pyta też, czy rozszerzenie może mieć do niej dostęp. Po Twojej zgodzie Chrome zachowuje ten dostęp, ale każda kolejna prośba nadal wymaga osobnego **Approve once**.
4. **Strona jest odczytywana w karcie w tle.** Rozszerzenie otwiera stronę docelową w karcie w tle, robi zrzut przez DevTools Protocol (to samo `Page.captureScreenshot`, którego używa aplikacja na komputer), zamyka kartę i przekazuje wynik karcie Lolly, która o niego prosiła.

::: details Jak działa zrzut SVG
Przy **SVG** rozszerzenie przechodzi po stronie, zamiast fotografować ekran. Skrypt spakowany z rozszerzeniem odczytuje układ strony w karcie w tle i zamienia stronę w kształty oraz tekst w konturach. Plik jest ostry w każdym rozmiarze, a każdą jego część można edytować. Obrazy na stronie zostają obrazami. To, co strona rysuje przez canvas, wideo lub efekt, którego SVG nie wyrazi, jest kopiowane ze zrzutu ekranu z tej samej chwili. Lolly porównuje wynik z tym zrzutem. Gdy różnica jest zbyt duża, SVG zawiera sam zrzut.

Aby zamienić tekst na krzywe w kroju pisma używanym na stronie, rozszerzenie przekazuje Lolly pliki czcionek wczytane przez stronę. Chrome nie przechowuje bajtów czcionki w miejscu dostępnym dla rozszerzenia, więc rozszerzenie ponownie prosi stronę o każdą czcionkę. Przeglądarka zwykle odpowiada ze swojej pamięci podręcznej, a własna polityka bezpieczeństwa strony nadal obowiązuje dla tego żądania.
:::

Zgoda obejmuje jedno żądanie i wygasa po 30 sekundach. W danym momencie tylko jedno żądanie może oczekiwać lub być wykonywane, a zatwierdzone żądanie zatrzymuje się po 55 sekundach. Jeśli strona Lolly zostanie zamknięta lub się zmieni albo strona docelowa przejdzie do innej witryny, żądanie zostaje anulowane.

::: warning Zrzuty korzystają z Twojej sesji przeglądarki
Strona wczytuje się z Twoją sesją przeglądarki, więc strona, na której jesteś zalogowany, może pokazać prywatne informacje w wyniku.
:::

Zrzut jest wykonywany w Twojej przeglądarce i sieci, więc `localhost` i witryny wewnętrzne działają. Zrzut nie jest wysyłany. Jedyny ruch sieciowy to wczytywanie przez przeglądarkę wybranej strony, a w przypadku SVG także ponowne pobranie plików czcionek tej strony.

Podczas wykonywania zrzutu możesz przez chwilę zobaczyć baner *„…started debugging this browser”* na tymczasowej karcie. Baner pochodzi z DevTools Protocol i znika po zakończeniu zrzutu.

<a id="reading-a-site-for-design-system-setup"></a>
<!--i:eti-globe-->
## Odczytywanie witryny dla Lolly Design System Setup

Źródło **Website** w Lolly Design System Setup tworzy punkt wyjścia systemu projektowego z witryny, którą już masz. W przeglądarce Chromium stronę odczytuje rozszerzenie. W aplikacji komputerowej sama aplikacja pobiera stronę. W przeglądarce bez rozszerzenia kafelek Website nie jest dostępny.

- **Jeden adres, jedna strona.** Po zatwierdzeniu rozszerzenie otwiera stronę w takiej samej karcie w tle, odczytuje wyrenderowany kod strony, tekst arkuszy stylów i kilka obrazów ikon i logotypów, a potem zamyka kartę. Rozszerzenie nie podąża za linkami ani nie przeszukuje witryny.
- **Arkusze stylów hostowane gdzie indziej** (w CDN lub usłudze czcionek) też są pobierane, ponieważ zawierają kolory i typografię strony. Żądania do innego źródła są wysyłane bez Twoich plików cookie. Żądania do tego samego źródła używają Twoich plików cookie, tak jak sama strona.
- **Wszystko ma limity**, zarówno liczba arkuszy stylów i obrazów, jak i liczba bajtów, więc złośliwa lub częściowo uszkodzona strona zwraca niepełny materiał zamiast powodować zawieszenie.
- **Parsowanie odbywa się na Twoim urządzeniu.** Bajty trafiają bezpośrednio z powrotem do karty Lolly, która o nie poprosiła i która przekształca je w kolory, typografię i logotypy.

Wklejenie adresu tylko wypełnia pole. Nic nie jest odczytywane, dopóki nie rozpoczniesz odczytu i nie naciśniesz **Approve once**.

<!--i:eti-lock-->
## Uprawnienia

Plik `manifest.json` rozszerzenia wymienia cztery uprawnienia oraz dostęp do witryn, o który prosi osobno dla każdej witryny. Ustawia `minimum_chrome_version: 111`, a bieżąca wersja to 0.6.0.

| Uprawnienie | Do czego służy | Kiedy jest przyznawane |
|---|---|---|
| `debugger` | Steruje kartą w tle przez DevTools Protocol, który robi zrzut ekranu, a dla SVG przechodzi przez stronę. | Podczas instalacji |
| `tabs` | Otwiera tymczasową kartę w tle i potem ją zamyka oraz sprawdza, czy od Twojego zatwierdzenia nie zmieniła się ani strona Lolly, ani strona docelowa. | Podczas instalacji |
| `scripting` | Uruchamia czytnik jednej strony w witrynie podanej jako źródło Website i pozwala rozszerzeniu odpowiadać Lolly pod dodanymi adresami przestrzeni roboczych. | Podczas instalacji |
| `storage` | Zapisuje identyfikator otwartej karty, tylko w pamięci sesji, aby karta zamknęła się także wtedy, gdy przeglądarka wstrzyma rozszerzenie w trakcie odczytu. Czyszczone przy następnym uruchomieniu. Przechowuje też dodane adresy przestrzeni roboczych, tylko na tym urządzeniu. | Podczas instalacji |
| `optional_host_permissions: ["http://*/*", "https://*/*"]` | Dostęp do witryn, nieprzyznawany podczas instalacji. Gdy naciśniesz **Approve once**, rozszerzenie prosi Chrome o dostęp do jednej witryny z tego żądania. Dodanie przestrzeni roboczej prosi o dostęp do jej adresu. | Przy pierwszym zatwierdzeniu żądania dla danej witryny lub dodaniu przestrzeni roboczej, po pytaniu Chrome |

Rozszerzenie odczytuje tylko zatwierdzoną przez Ciebie stronę. Nie odczytuje ani nie wysyła Twoich danych przeglądania.

<!--i:eti-help-->
## Rozwiązywanie problemów

- **Nadal widzisz „Pobierz rozszerzenie”?** Odśwież kartę z Lolly.
- **Na tej stronie nic się nie dzieje?** Rozszerzenie działa na `https://lolly.tools` i pod dodanymi adresami przestrzeni roboczych. Dla Lolly na własnym serwerze [dodaj jej adres](#use-the-extension-with-your-own-lolly), a potem odśwież kartę. Pakiet deweloperski przyjmuje też `http://localhost:5173`.
- **Przechwytywanie się nie udaje?** Sprawdź, czy adres URL jest dostępny i zaczyna się od `http://` lub `https://`. Niektóre strony blokują automatyczne przechwytywanie. Po naciśnięciu **Anuluj**, zamknięciu okna zatwierdzania lub oczekiwaniu dłuższym niż 30 sekund zacznij przechwytywanie od nowa.
