# Pytania & odpowiedzi

Często zadawane pytania, wyświetlane jako akordeon na `/info/start/faq.html`.

**Jak utrzymywać:** każdy nagłówek `##` poniżej jest pytaniem. Wszystko pod nagłówkiem,
aż do następnego `##`, jest odpowiedzią. Odpowiedzi używają uproszczonego Markdown witryny:
oddzielaj akapity pustą linią. Tutaj dodawaj, usuwaj lub przestawiaj pytania i
uruchom ponownie `pnpm run build:info` (lub `pnpm run dev:web`).
Proces budowania ignoruje wszystko nad pierwszym `##` (ten tytuł i te uwagi).

Kolejność jest dla początkujących: najpierw haczyk, potem Twoje pliki, potem pobranie
i uruchomienie Lolly, następnie organizacje, a na końcu sposób powstania. Kotwica każdego pytania
powstaje z angielskiego pytania na tej samej pozycji, więc tłumaczenie zachowuje
angielską kolejność.

## Dlaczego to jest bezpłatne? Gdzie jest haczyk?

**Zbudowaliśmy Lolly dla siebie.** SUSE potrzebowało tysięcy plików zgodnych z marką, tworzonych bez przekazywania czegokolwiek zewnętrznym usługom. Zbudowaliśmy więc narzędzie, które robi to wszystko na urządzeniu, i udostępniliśmy je jako open source, tak jak wszystko inne, co tworzymy. Nadal je utrzymujemy, bo używamy go codziennie. **Nie ma żadnych zobowiązań:** wszystko tutaj działa z nami lub bez nas.

Każda wydana wersja zachowuje swoją licencję open source, więc nikt nie może odebrać kopii, której już używasz.

## Ile SUSE zachowuje dla siebie? (czyli kiedy zostaniemy na lodzie)

Silnik, aplikacje, schematy i ogólne narzędzia są open source. SUSE nie udostępnia swoich znaków towarowych, narzędzi związanych z marką ani prac łączących Lolly z własnymi systemami IT.

Gdy inna firma zamknęła w 2023 roku źródła swojego Linuksa dla przedsiębiorstw, SUSE współtworzyło [OpenELA](https://openela.org), aby ten kod pozostał otwarty.

## Skąd nazwa „Lolly Tools”?

W Australii, Nowej Zelandii i Wielkiej Brytanii lolly to słodycz. Narzędzie czeka, aż po nie sięgniesz, a Lolly między użyciami nie działa i Cię nie obserwuje.

## Dlaczego wszystko jest zielone?

lolly.tools otwiera się w [Lolly Demo](/info/lolly-demo.html), przykładowym systemie projektowym, którego głównym kolorem jest zielony. Wybierz inny [wariant kolorystyczny](/info/colourways.html) albo przełącz się na własny system projektowy w sekcji [Ustawienia → Systemy projektowe](/#/settings?focus=design-systems-section).

## Czy mogę używać własnej marki?

Tak. **Lolly Design System Setup** (`#/start`) buduje system projektowy z jednego koloru, pliku tokenów projektowych lub gotowego projektu. Potem korzystają z niego wszystkie narzędzia. Kroki pokazuje [Dodaj swoją markę](/info/quickstart.html#put-your-brand-in).

System projektowy od Twojej organizacji ma kłódkę i jest tylko do odczytu. Aby go zmienić, utwórz edytowalną kopię.

## Gdzie jest to, co zrobiłem wczoraj?

- **Po naciśnięciu Zapisz lub Zapisz jako:** otwórz **Projekty** na ekranie głównym, w tej samej przeglądarce lub aplikacji.
- **Po naciśnięciu tylko Pobierz:** zajrzyj do folderu z pobranymi plikami, a potem do sekcji **Zasoby**.

Wszystkie przypadki opisuje [Znajdź i odzyskaj swoją pracę](/info/find-your-work.html).

## Zamknąłem kartę. Czy moja praca przepadła?

Zapisana praca jest w sekcji **Projekty**. Niektóre narzędzia [zapisują na bieżąco](/info/find-your-work.html#which-tools-save-as-you-work) i ich niezapisana praca też jest w sekcji **Projekty**. W pozostałych niezapisana praca przepada po zamknięciu karty, więc najpierw naciśnij **Zapisz jako**.

## Jak zmienić język?

Otwórz menu w górnym rogu ekranu głównego i wybierz **Język**. Lolly ma ich 27. Te przewodniki mają własny przycisk języka obok pola wyszukiwania.

## Jak usunąć tło ze zdjęcia?

Dodaj zdjęcie do **Zasobów**, otwórz je i wybierz **Usuń tło…**. Lolly zapisze wyciętą kopię, a zdjęcie zostanie na Twoim urządzeniu. Przy jednolitym tle wybierz **Klucz koloru**. Ta metoda niczego nie pobiera.

## Czy mogę udostępnić pracę jako plik zamiast linku?

Tak. Gdy praca zawiera własne zdjęcia lub dużo tekstu, wybierz w oknie udostępniania plik **.lolly**. Jeden plik mieści projekt, jego obrazy i, jeśli tak wybierzesz, narzędzie.

Twoje imię i nazwisko trafia do pliku tylko wtedy, gdy pozwala na to Twój profil. Licencjonowane grafiki są pomijane, chyba że samodzielnie je dołączysz. Każdy wybór wyjaśnia [Udostępnianie pracy](/info/using.html#sharing-your-work).

## Do czego służą dane mojego profilu?

Wypełniają narzędzia, które o nie proszą, na przykład nazwisko na identyfikatorze. Zostają na Twoim urządzeniu i nie trafiają do plików, chyba że włączysz tę opcję. Co wysyłają Sync i Lolly Work, podaje [Polityka prywatności](/info/privacy.html).

## Jak pobrać aplikacje mobilne lub komputerowe?

[Lolly na Twoim urządzeniu](/info/install.html) ma przewodnik i plik do pobrania dla każdego telefonu, tabletu i komputera.

Twoja organizacja może też zbudować własną kopię aplikacji: zobacz [Przewodnik budowania](/info/build-guide.html).

## Lolly mówi, że wymaga WebGPU. Co mogę zrobić?

Lolly rysuje za pomocą WebGPU, funkcji graficznej aktualnych przeglądarek. Spróbuj po kolei:

1. Zaktualizuj przeglądarkę.
2. Włącz akcelerację grafiki lub akcelerację sprzętową w ustawieniach przeglądarki, a potem uruchom ją ponownie.
3. Użyj [sprawdzonej przeglądarki](/info/supported-environments.html).
4. Na Macu, iPhonie lub iPadzie [zainstaluj aplikację](/info/install.html).

## Czy Lolly może edytować i renderować moje pliki Figma, Penpot, Illustrator lub InDesign?

Tak. W **Lolly Design** wybierz **Zaimportuj projekt** i wskaż plik: Figma **.fig**, Penpot **.penpot**, Illustrator **.ai**, InDesign **.idml** lub **.indd**, Photoshop **.psd**, PowerPoint **.pptx**, **.pdf**, **.dxf**, dokument Affinity albo **dowolny SVG**. Nie potrzebujesz konta, wtyczki ani licencji na aplikację do projektowania.

Tekst pozostaje edytowalny, a obrazy trafiają do Twojej biblioteki. Co przechodzi z każdej aplikacji, podaje [Importuj projekt](/info/design-import.html).

## Czy dwie osoby mogą pracować nad tym samym projektem bez internetu?

Tak, w tej samej sieci, także przez hotspot z telefonu. Jedna osoba wysyła zaproszenie jako link, kod QR lub krótki kod, a druga je przyjmuje. Dla osób w różnych sieciach użyj Lolly Work. Zobacz [Wspólna praca](/info/collaborate.html).

## Jak włączyć lub wyłączyć funkcję?

Otwórz [Ustawienia → Dodatkowe opcje](/#/settings?focus=feature-flags-section) i użyj przełączników. Niektóre może ustawić Twoja organizacja i te są oznaczone.

## Czym utility różnią się od narzędzi?

Narzędzie tworzy coś nowego. Narzędzie pomocnicze robi jedną rzecz z plikiem, który już masz, na przykład zmniejsza PDF, konwertuje zdjęcie lub usuwa ukryte dane. Plik zostaje na Twoim urządzeniu, więc umowa czy zdjęcie rodzinne nie trafia na nieznaną stronę. [Zobacz narzędzia pomocnicze](/info/utilities.html).

![Karta Narzędzia pomocnicze z Lolly Compare, Lolly Convert, Prepare for sharing i Lolly Verify](/t/url-shot?url=%2F%23%2Fu&width=1440&height=900&dpi=192&waitMs=1600&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone!important%7D&tolerance=0.03&format=svg&walker=1&dark=1&filename=use-utilities&try=1)

## Czy nasza organizacja może używać SSO, wspólnych projektów i zatwierdzeń?

Tak, z **Lolly Work**, serwerem open source prowadzonym przez Twoją organizację. Dodaje logowanie jednokrotne, wspólne projekty i zasoby, zatwierdzanie i zapisy audytu.

Jeśli Twoja organizacja ma już Lolly Work, przeczytaj [Używaj Lolly w swojej organizacji](/info/organisation.html). Aby uruchomić serwer, zacznij od strony [Wdrażanie Lolly Work](/info/work-deployment.html).

## Jakich trudności mogę się spodziewać przy wdrażaniu Lolly?

Zmiana sposobu pracy zespołu trwa dłużej niż instalacja. Ktoś musi przygotować system projektowy i pierwsze szablony. Zacznij od jednej rzeczy, którą zespół robi często, i porównaj starą wersję z nową.

Role, pilotaż i to, co warto mierzyć, opisuje [Wdrożenie i zarządzanie](/info/adoption-governance.html).

## Czy Lolly powstało przez „vibe coding”?

Lolly zbudowali razem ludzie i modele AI. Człowiek stworzył architekturę, sprawdzał kod i kierował stroną wizualną. Kilka modeli różnych firm pomagało przy kodzie, badaniach i w wielu miejscach przy treści.

Ostrzeżenie o luce wysokiej lub krytycznej wagi w zależnościach Lolly blokuje wydanie. Wyjątek wymaga zatwierdzenia i pisemnego uzasadnienia. [SECURITY.md](https://github.com/lolly-tools/lolly/blob/main/SECURITY.md#dependency-audit-exceptions) wymienia obecne wyjątki i wyjaśnia, jak zgłosić lukę.

Proces budowania odrzuca też sformułowania, które brzmią maszynowo, w komentarzach kodu, w aplikacji i w tej dokumentacji, żeby tekst był prosty. Efekt uboczny jest taki, że detektorowi może być trudniej rozpoznać, który tekst napisał model. Nie było to naszym zamiarem.

**Informacja o wykorzystaniu generatywnej AI:**

- **Kod napisany przez LLM:** Opus 4.8, Gemini 3.1, Qwen3-Coder-Next, Codex Sol (ta lista może się rozszerzać)
- **Poszukiwanie rozwiązań z LLM:** Gemini 3.1, Fable, Codex Astra
- **Dokumentacja:** Sonnet 5
- **Biblioteki open source:** Ich autorzy, wskazani w SBOM, komentarzach i nagłówkach plików

Ta lista nie obejmuje modeli dołączonych do Lolly.

**Wkład ludzi:**
- **Pomysły, recenzje i opinie:** Ravan Naidoo, Matthias Eckermann, Kelly Andrews, Ryan Kleeman, Peter Chamalian, społeczność Penpot, Tim Hildred (lista nie jest wyczerpująca)
- **Architektura, kierownictwo artystyczne & sprzątanie po AI:** Andy Fitzsimon

## Gdzie podziały się narzędzia z marką SUSE?

Są w prywatnym repozytorium, bo zawierają znaki towarowe SUSE. Publiczna kopia Lolly ma ogólne narzędzia i pusty system projektowy do wypełnienia.

## Jaki smak ma logo Lolly?

Limonka, mięta albo jabłko, zależy, kogo zapytasz.

## Co Lolly rozumie przez suwerenność treści?

Decydujesz, jak powstaje Twoja treść, gdzie jest przechowywana, dokąd trafia i przez jakie systemy przechodzi. Każdą możliwość i jej granice wyjaśnia [Suwerenność treści](/info/content-sovereignty.html).

## Czy możemy zachować obecny DAM?

Tak. Obsługiwany DAM może pozostać źródłem referencyjnym, a Lolly Work połączy wybrane zasoby z narzędziami Lolly. Dostęp do źródeł, dozwolone zmiany, prawa do użycia i zatwierdzanie gotowego wyniku to osobne decyzje. [Używanie Lolly z obecnym DAM](/info/use-with-dam.html) wyjaśnia ten układ, a [doświadczenia SUSE z Brandfolder](/info/suse-brandfolder.html) opisują udane użycie podczas wdrożenia.
