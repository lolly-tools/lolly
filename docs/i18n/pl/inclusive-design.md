# Projektowanie inkluzywne

Możesz ograniczyć ruch, zwiększyć kontrast, powiększyć tekst, ukryć kolorowe podglądy i korzystać z Lolly w ponad 25 językach. Te ustawienia zmieniają aplikację, a eksporty zostawiają bez zmian.

*Ostatnia aktualizacja: 30 grudnia 2026*

> **Nasza postawa.** Społeczność open source obejmuje nas wszystkich. Oprogramowanie, które każdy
> może czytać, uruchamiać i zmieniać, zasługuje na miano otwartego dopiero wtedy, gdy każdy może
> z niego naprawdę korzystać, bez względu na to, co widzi, słyszy, przetwarza, mówi lub w co wierzy. Dlatego
> udogodnienia traktujemy jako formę święta, nigdy jako kompromis: ustawienie, dzięki któremu
> Lolly jest dla kogoś spokojniejsza, głośniejsza, większa lub bardziej znajoma, nie jest
> gorszą wersją produktu. To jest ten produkt, który wychodzi naprzeciw kolejnej osobie
> tam, gdzie ona jest.

::: cards
- <!--i:eti-sliders--> **[Cztery przełączniki, jedna karta](#accessibility-settings)** Reduce motion, High contrast, Large text i Hide colourful previews. Każdy jest wyłączony, dopóki go nie włączysz, i żaden nie sięga płótna ani eksportów.
- <!--i:eti-volume--> **[Spokojniej lub bogaciej](#turning-it-down-turning-it-up)** Wycisz interfejs albo podkręć dźwięk i muzykę. Każda warstwa ma własny przełącznik.
- <!--i:eti-globe--> **[Twój język](#your-language)** Ponad 25 języków, układy od prawej do lewej i każdy język zapisany własnym pismem.
:::

<!--i:eti-pen-tool-->
## Twoja praca pozostaje Twoja

Lolly to narzędzie twórcze: ludzie przychodzą tu robić rzeczy, które ich przedstawiają. Stąd reguła dla wszystkich udogodnień poniżej: **dostosowanie aplikacji nigdy nie zmienia Twojej pracy**.

Preferencje dostępności zmieniają wygląd interfejsu Lolly: menu, kart, nawigacji i pisma. Są zbudowane tak, by nigdy nie sięgać do płótna narzędzia ani etapów eksportu, a automatyczne testy przerywają budowanie, jeśli style którejś preferencji tam dotrą.

<!--i:eti-sliders-->
## Ustawienia dostępności

Lolly stosuje się do sygnałów samej platformy, na przykład systemowego trybu ciemnego i preferencji ograniczonego ruchu. Pola formularzy uwzględniają też systemowe tryby zwiększonego kontrastu i wymuszonych kolorów, a aplikacja na iPhone'a i iPada systemowy rozmiar tekstu. Do tego Lolly ma cztery własne, opcjonalne preferencje na jednej prostej karcie w **Ustawieniach**:

- <!--i:pause--> **Reduce motion** wyłącza przejścia, przesunięcia i ozdobne animacje w aplikacji. Nigdy nie zastępuje systemowego ustawienia ograniczonego ruchu: do uspokojenia aplikacji wystarczy jedno z nich, a po wyłączeniu przełącznika Lolly znów decyduje system. Gdy jest włączony, przesunięcie palcem w trybie prezentacji nadal zmienia slajd, ale slajd nie podąża za palcem. Animowane eksporty poruszają się dokładnie tak, jak zostały zaprojektowane.
- <!--i:sunburst--> **High contrast** wzmacnia obramowania, tekst i obwódki fokusu wokół Twojej pracy. Słowa rysowane w głównym kolorze Twojego systemu projektowego osiągają APCA Lc 75, a obwódka fokusu klawiatury rośnie do 3 px, z pasem koloru strony po obu stronach. Kolory marki i płótno zostają dokładnie takie, jakie są.
- <!--i:font--> **Large text** powiększa pismo i ikony aplikacji o jedną piątą, a górny pasek i zwykłe kontrolki rosną, aby je pomieścić. Stosuje się do niego także dokumentacja, w aplikacji i na lolly.tools/info. Na iPhonie lub iPadzie z większym systemowym rozmiarem tekstu obowiązuje większy z obu.
- <!--i:eyeoff--> **Hide colourful previews** zastępuje grafiki podglądów w galerii spokojnymi kartami z ikoną i tekstem oraz zmniejsza o połowę nasycenie i kontrast miniatur projektów, więc nadal można je rozpoznać bez szumu kolorów. Pełny kolor wraca, gdy tylko otworzysz narzędzie, więc intensywne obrazy widać tylko tam, gdzie chcesz pracować.

![Karta Dostępność w Ustawieniach: cztery proste przełączniki Reduce motion, Hide colourful previews, High contrast i Large text, każdy z podpowiedzią, a dalej wybór dominującej ręki, prawej lub lewej, i przełącznik Dźwięk z suwakiem Sound shape](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Da11y-section&width=430&height=900&dpi=192&waitMs=2000&scrollDepth=1300&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D&walker=1&format=svg&cropSelector=.profile-card--a11y&dark=1&filename=incl-a11y-card)

::: details Co Reduce motion zostawia w bezruchu
Przy ograniczonym ruchu, włączonym w systemie lub przełącznikiem Lolly:

- powitanie przy pierwszej wizycie pokazuje gotowego lizaka, zamiast go rysować;
- znak Lolly stoi nieruchomo podczas wczytywania pliku lub nakładania stylu, a rysowane kreską zwierzęta w pustych sekcjach się nie ruszają;
- animowane okładki w galerii pokazują nieruchomą klatkę, a na telefonie Cover Flow nie daje drgnięcia, gdy okładki mijają środek;
- liczby powiększenia w Lolly Design zmieniają się od razu, bez przewijania cyfr;
- wizualizator odtwarzacza Neurospicy się nie uruchamia, a wskaźniki poziomu leżą płasko;
- przycisk losowania w generatorze muzyki się nie kręci;
- Jelly effects i Wobbly windows, gdy je włączysz, stosują się do tego samego ustawienia;
- strony dokumentacji odczytują ten sam przełącznik.
:::

Na tej samej karcie jest **Dominująca ręka**. Na składanym telefonie, iPhone Duo lub prawie kwadratowym ekranie dotykowym, gdzie Lolly pokazuje narzędzie w dwóch panelach, sterowanie jest po stronie przeciwnej do ręki, którą rysujesz ([Składane telefony i iPhone Duo](/info/using.html#foldables-and-iphone-duo)).

Możesz ustawić je od razu: [otwórz ustawienia dostępności](/#/settings?focus=a11y-section). W Ustawieniach Dostępność ma własną pozycję na liście bocznej, a wyszukiwanie w aplikacji znajduje każdy przełącznik po słowach, których ludzie naprawdę używają, takich jak ruch, kontrast czy większy tekst. Dzięki temu przełączniki znajdzie także ktoś, kto ledwo odczytuje obecną stronę.

Poza preferencjami aplikacja jest zbudowana tak, by działać z klawiaturą i czytnikiem ekranu:

- **Nazwy i stany.** Kontrolki mają dostępne nazwy i stany naciśnięcia, a zmiany są ogłaszane czytnikom ekranu.
- **Obsługa klawiaturą.** Link **Skip to content** przenosi fokus do treści strony. Nakładki zamyka Escape, narzędzia do rysowania reagują na pojedyncze klawisze, strzałki przesuwają zaznaczenie, a fokus klawiatury jest widoczny, jeszcze mocniej przy wysokim kontraście.
- **Cover Flow.** Gdy przewijasz Cover Flow w galerii, czytnik ekranu ogłasza narzędzie na środku i jego pozycję, na przykład „Chart, 2 of 6”, gdy okładki się zatrzymają.
- **Powitanie przy pierwszej wizycie.** To mała karta w rogu galerii, a nie okno dialogowe, więc nie przejmuje fokusu: klawiatura dociera do jej przycisku w kolejności czytania, a Escape chowa powitanie.
- **Otwieranie zapisanego dokumentu.** Narzędzie jest ogłaszane dopiero wtedy, gdy edytor przyjmuje dane, więc nic wpisanego zaraz potem nie ginie. Karta otwierania ustawia fokus na swoim tytule, więc przypadkowa spacja lub Enter nie anuluje otwierania.
- **Pokrętła na telefonie.** Pokrętła z podziałką, które Lolly Darkroom pokazuje na telefonie, są dla technologii wspomagających zwykłymi suwakami i reagują na strzałki, Page Up, Page Down, Home i End.
- **Czytelne akcenty.** Słowa i ikony, które aplikacja rysuje w głównym kolorze Twojego systemu projektowego, używają odcienia o kontraście co najmniej 4,5:1 na powierzchniach aplikacji.

<!--i:eti-volume-->
## Wyciszyć albo podkręcić

Osoby neuroatypowe to nie jedna grupa z jedną potrzebą. Ten sam mózg, który w trudny dzień przytłacza ściana kolorowych miniatur, innego dnia może szukać silnych bodźców. Dlatego Lolly pomaga w obu kierunkach, zawsze z Twojego wyboru:

- <!--i:moon--> **Wyciszyć.** Reduce motion i Hide colourful previews ograniczają interfejs do ikon, tekstu i jednego koloru akcentu. Nawigacja jest spokojna dla osób z ADHD, w spektrum autyzmu i z dysleksją, którym trudno przeglądać gęste, różnorodne obrazy. Spokojniejsza wersja nie odbiera niczego, czego potrzebujesz: ulubionych, przypinania ani działań.
- <!--i:neurobeat--> **Podkręcić.** Tryb Neurospicy to celowa warstwa bodźców: muzyka do skupienia, którą Lolly komponuje w trakcie odtwarzania, mikser atmosfery z osobno regulowanymi dźwiękami otoczenia, wizualizator i efekty dźwiękowe interfejsu. Jest dla osób, które najlepiej skupiają się przy wielu bodźcach. Domyślnie jest wyłączony i nigdy nie gra bez Twojej prośby.
- <!--i:sliders--> **Dźwięk ma kształt.** Jednym trudno znieść mokre, bulgoczące dźwięki, innym stuknięcia i drapanie, więc suwak pod przełącznikiem Dźwięk przesuwa wszystkie dźwięki interfejsu między tymi skrajnościami: okrągłe krople i bas po stronie Bouba, suche stuknięcia i metal po stronie Kiki, a między nimi dzwonki. Każdy koniec pomija to, z czego zrobiony jest drugi, a żaden dźwięk interfejsu nie używa głosu.
- <!--i:sliders--> **Dźwięk jest niezależny.** Każda słyszalna warstwa ma własny przełącznik, więc możliwy jest i spokojny obraz z bogatym dźwiękiem, i odwrotnie.

![Karta narzędzia pomocniczego na ekranie szerokości telefonu: spokojny kafelek z ikoną i tekstem, który zachowuje przyciski ulubionych, przypięcia i informacji](/t/url-shot?url=%2F%23%2Fu&width=430&height=900&dpi=192&waitMs=2400&scrollDepth=900&css=.welcome-dialog%2C.personalize-nudge%7Bdisplay%3Anone%7D.gtile%7Bcontent-visibility%3Avisible%7D&format=svg&walker=1&cropSelector=.gtile--utility%5Bdata-tool-id%5D&dark=1&filename=incl-utility-card)

![Odtwarzacz Neurospicy zadokowany nad aplikacją: tytuł utworu i sterowanie z przyciskiem głośności, osobna głośność efektów oraz mikser atmosfery z podniesionymi suwakami Wind, Birdsong i Crickets](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dplayer&width=1440&height=1700&dpi=192&waitMs=3200&css=%5Bdata-viz-canvas%5D%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-sec-head%3D%22atmosphere%22%5D%3Bwait%3A500&format=png&cropSelector=%23neuro-dock&dark=1&filename=incl-neuro-player)

![Wizualizator otwarty nad aplikacją, który maluje muzykę jako ruchome pole, z własnym sterowaniem i głośnością](/t/url-shot?url=%2F%23%2F%3Fneuro%3Dviz&width=1440&height=900&dpi=96&waitMs=2000&waitSelector=.audio-dock%5Bdata-demo-settled%5D&walker=1&format=svg&cropSelector=.audio-dock&css=.audio-dock%20*%7Bbackdrop-filter%3Anone%21important%7D&dark=1&filename=incl-neuro-viz)

<!--i:eti-globe-->
## Twój język

- <!--i:globe--> Interfejs i dokumentacja Lolly są przetłumaczone na ponad 25 języków, a **kolejność języków ustalamy według liczby osób, które nimi mówią**, a nie według przychodów z rynku: hindi, bengalski, urdu i indonezyjski pojawiły się w tych samych turach co francuski i niemiecki.
- <!--i:convert--> Pisma od prawej do lewej, takie jak arabskie, mają pełny układ od prawej do lewej.
- <!--i:layers--> Języki są odrębne i nie zastępują się nawzajem. Indonezyjski i malajski to osobne katalogi, chiński tradycyjny i uproszczony również, a atrybut języka jest ustawiany przed pierwszym narysowaniem strony. Dzięki temu znaki Han i czcionki zastępcze wyświetlają się poprawnie dla Twojego języka, a nie dla podobnego.
- <!--i:checklist--> Menu języków podaje każdy język jego własną nazwą i pismem i można je ułożyć według liczby mówiących, więc nie musisz znać angielskiej nazwy swojego języka. Gdy język przeglądarki różni się od języka Lolly, wybór języka proponuje też powitanie przy pierwszej wizycie.

Nowy tekst trafia do innych języków w następnej turze tłumaczeń. Tekst dodany po ostatniej turze jest do tego czasu po angielsku.

![Ustawienia wyglądu po arabsku na ekranie szerokości telefonu: pełny układ od prawej do lewej, a nie samo lustrzane odbicie](/t/url-shot?url=%2F%23%2Fprofile%3Ffocus%3Dappearance-section%26lang%3Dar&width=430&height=900&dpi=192&waitMs=2200&scrollDepth=950&css=.welcome-dialog%2C.personalize-nudge%2C.profile-appearance-sub%2C.profile-card--appearance%20.help-tip-host%2C%23default-view-pref%7Bdisplay%3Anone!important%7D&walker=1&format=svg&cropSelector=.profile-card--appearance&dark=1&filename=incl-profile-rtl)

<!--i:eti-users-->
## Różnorodność kultur

- <!--i:palette--> lolly.tools otwiera się w [Lolly Demo](/info/lolly-demo.html), pokazowym systemie projektowym Lolly, a neutralny Lolly Starter jest o jedno przełączenie dalej. Lolly istnieje po to, by Twoja tożsamość, paleta i pismo zastąpiły nasze w kilka minut.
- <!--i:pentool--> Czcionki przesłane i pobrane z Google są poprawnie składane w różnych pismach, więc nazwiska, znaki diakrytyczne i tekst niełaciński eksportują się jako dobrze narysowane kontury, a nie puste ramki czy zamienniki. Pisma, dla których Lolly nie ma jeszcze czcionki, na przykład tamilskie, etiopskie lub syryjskie, trafiają do pliku PDF, EPS lub WMF jako obraz słów. Przypadki wymieniają [informacje o wydaniu 1.2.0](https://github.com/lolly-tools/lolly/releases/tag/v1.2.0).
- <!--i:sparkle--> Emoji w Twoim tekście pochodzą z zestawu, który wybierzesz, a nie z przypadkowego zestawu w urządzeniu, i każdy zestaw ma własne przypisanie autorstwa. Gdy marka je przekolorowuje, odcienie skóry, flagi i niestandardowe symbole domyślnie zachowują swoje kolory.
- <!--i:people--> Teksty unikają idiomów i odniesień kulturowych, które źle się tłumaczą, a tłumacze dostają teksty bez fragmentów znaczników.

<!--i:eti-monitor-->
## Czego Lolly potrzebuje do działania

Aplikacja webowa potrzebuje do uruchomienia WebGPU: przeglądarki, która potrafi utworzyć adapter i urządzenie WebGPU, przez HTTPS. Wyklucza to część starszych urządzeń i przeglądarek, a Lolly wyjaśnia ten wymóg, zanim otworzy narzędzie. Komunikat wymienia działające przeglądarki, a co zostało sprawdzone, podają [Obsługiwane środowiska](/info/supported-environments.html).

<!--i:eti-shield-check-->
## Zobowiązania etyczne

- <!--i:lock--> **Prywatność wynikająca z architektury.** Twoja praca zostaje na Twoim urządzeniu, w kodzie nie ma skryptów śledzących ani analityki, a nieliczne połączenia z siecią wymienia [Polityka prywatności](/info/privacy.html). Preferencje dostępności i języka są zapisane na Twoim urządzeniu i kopiowane tylko do kopii zapasowej lub kopii Sync, którą tworzysz samodzielnie: czyjaś niepełnosprawność lub język nigdy nie jest telemetrią. Aplikacja pobiera tłumaczenie dla Twojego języka z własnego adresu, tak jak każdą inną swoją część.
- <!--i:server--> **Serwery organizacji są osobne.** Serwer Lolly Work, który organizacja prowadzi dla swoich członków, może przechowywać zdarzenia użycia złożone z etykiet, na przykład identyfikatora narzędzia, na poziomie ustalonym przez organizację i z klienta, którego ona podłączy. Własne aplikacje Lolly nie wysyłają mu dziś żadnych zdarzeń, a takie zdarzenia nigdy nie zawierają ustawień dostępności ani języka. Zobacz [Telemetria i pulpity](/info/work-telemetry.html).
- <!--i:shieldcheck--> **Pochodzenie.** Eksporty mogą mieć Content Credentials, a treści wygenerowane przez AI są tak oznaczone. Odbiorcy powinni wiedzieć, jak powstały media, a twórcy zasługują na narzędzia, które potrafią udowodnić, że praca jest ich. Zobacz [Nasze stanowisko w sprawie AI](/info/ai-stance.html).
- <!--i:check--> **Bez manipulacji.** Preferencje to zwykłe przełączniki, wyłączone, dopóki ich nie wybierzesz, a zwyczaje platformy (natywne przewijanie, skróty przeglądarki, standardowe okna) są szanowane.
- <!--i:convert--> **Dobre dla pracy każdego.** Te same cechy, dzięki którym narzędzie działa w trudny dzień, przyspieszają je w każdy inny. Narzędzia oparte na ograniczeniach prawie nie zajmują Twojej uwagi wyborami, które powinien podjąć szablon, a renderowanie na urządzeniu pozwala pracować przy słabym połączeniu lub na zablokowanym komputerze. Szerzej opisuje to przewodnik [Jak Lolly wypada na tle innych](/info/positioning.html).

<!--i:eti-flask-->
## Pilnują nas testy

Projektowanie inkluzywne to tutaj zasada, której pilnują testy. Silnik, powłoki i narzędzia społeczności są publiczne, więc każde stwierdzenie na tej stronie można sprawdzić w kodzie, a gdy któreś przestaje być prawdą, testy przerywają budowanie:

- każdy atrybut dostępności tylko coś dodaje, więc gdy nic nie jest włączone, zwykłe działanie się nie zmienia;
- style żadnej preferencji nie docierają do płótna narzędzia ani etapów eksportu;
- obie kopie każdej preferencji w aplikacji są ze sobą zgodne.

Gdy udogodnienie i funkcja się wykluczają, przeprojektowujemy funkcję. Gdy ustawienie ukrywania podglądów schowało też przyciski na kartach narzędzi pomocniczych, naprawa polegała na zachowaniu przycisków.

Jeśli coś w Lolly Cię wyklucza, na przykład brakujący język, przytłaczający moment albo założenie, którego nie zauważyliśmy, to jest błąd. Napisz do nas: [fitzy@suse.com](mailto:fitzy@suse.com).
