# Lolly Design System Setup

<a id="design-system-setup"></a>

Dodaj logo, kolory i czcionki, a użyje ich każde narzędzie Lolly. [Otwórz Design System Setup](/#/start).

![Sekcja Kolory w Lolly Demo: po lewej paleta, po prawej plakat w tych kolorach](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=brand-colours)

<!--i:eti-checklist-->
## Zacznij od jednego kroku

::: steps
- <!--i:eti-image--> **[Dodaj logo](#logos)** Lolly wypisze jego kolory, a Ty wybierzesz główny.
- <!--i:eti-palette--> **[Dodaj kolory](#the-first-colour)** Wklej je, wybierz lub pobierz z obrazu.
- <!--i:eti-type--> **[Wybierz krój pisma](#type)** Użyj czcionki Google lub własnego pliku.
- <!--i:eti-download--> **[Wyeksportuj](#move-a-brand-between-devices)** Zapisz cały system projektowy jako jeden plik.
:::

Każdy krok jest opcjonalny, a kolejność dowolna. [Wypróbuj kartę](/#/tool/card), aby zobaczyć swoje ustawienia w projekcie. Jeśli masz księgę znaku, zacznij od przewodnika [Od księgi znaku do systemu projektowego](/info/onboard-a-brand.html).

::: try business-card doors-post studio-door-sign
:::

<!--i:eti-shapes-->
## Logos

Upuść pliki logo w sekcji **Logotypy**. Lolly zaproponuje slot dla każdego pliku. Naciśnij **Umieść**, aby potwierdzić.

Jest osiem opcjonalnych slotów: poziomy i pionowy, każdy w wersji podstawowej, odwróconej, mono i mono odwróconej. Gdy Lolly zapyta **Który kolor jest główny?**, wybierz kolor i naciśnij **Użyj tych kolorów**.

::: details Zrób logo z nazwy
Otwórz [Wordmark](/t/wordmark) i wpisz nazwę. Narzędzie składa słowo czcionką Twojego systemu projektowego i eksportuje SVG z literami zamienionymi na krzywe. Potem upuść plik w sekcji **Logotypy**.
:::

::: details Pliki logo, przycinanie i dodatkowe logotypy
- **Typy plików.** Slot przyjmuje SVG, PNG, JPEG lub WebP. Plik SVG daje dokładne kolory. Pozostałe dają kolory, które zajmują dużą część logo.
- **Inny slot.** Naciśnij **Zmień slot**, aby zobaczyć wszystkie osiem. **Zastąp** wymienia logo w zajętym slocie.
- **Szerokie marginesy.** Lolly proponuje ich przycięcie. Naciśnij Escape, aby zostawić oryginał.
- **Brakujące wersje.** Do pustego slotu Lolly może zrobić wersję mono lub odwróconą. Propozycja ma oznaczenie *Wygenerowano*.
- **Niestandardowe znaki** są na ikonę, herb lub faviconę.
- **Kolejny zestaw logo.** Dla submarki, produktu lub wydarzenia naciśnij **+ Dodaj kolejne logo**. Kiedy go użyć, pokazują [Architektury marek](/info/brand-architectures.html).
- **Kolory z logo.** Główny kolor staje się Twoim kolorem podstawowym. Ciemny neutralny staje się kolorem tekstu. **Nie teraz** zostawia kolory w **Zasobniku**. W nowej instalacji Lolly od razu stosuje najbardziej prawdopodobny kolor i pokazuje **Wycofaj**.
:::

<!--i:eti-palette-->
## Colours

### Pierwszy kolor

Użyj pola na górze sekcji **Kolory**.

- **Wklej** wartość szesnastkową, `rgb()` lub `oklch()`, nazwę koloru albo całą listę i naciśnij **Dodaj**.
- **Wybierz kolor** próbką albo z ekranu, jeśli Twoja przeglądarka ma pipetę.
- **Upuść obraz**, aby wziąć jego kolory. Obraz zostaje na tym urządzeniu.

Twój pierwszy kolor staje się kolorem **podstawowym**.

### Role kolorów: jak nazywają się kolory

Rola to zadanie koloru, nazwane Twoimi słowami. W sekcji **Role kolorów** nazwij rolę, wybierz jasny i ciemny kolor, a potem wskaż, do czego narzędzia mają jej używać.

![Tabela Role kolorów zmyślonej marki tkanin: Main, Accent, Supporting i Tertiary, każda z jasnym kolorem, ciemnym kolorem i zastosowaniem](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=wefthouse&width=2720&height=2000&dpi=192&waitMs=1800&drive=click%3A%5Bdata-be-roles-fold%5D%20%3E%20summary%3Bwait%3A600&cropSelector=%5Bdata-be-roles-fold%5D&format=svg&walker=1&dark=1&filename=bs-colour-roles)

| Jak Lolly to odczytuje | Do czego służy |
|---|---|
| **Kolor wiodący** | Duże kształty i przyciski |
| **Kolor partnera** | Drugi kolor w pracy |
| **Tło** | Za wszystkim innym |
| **Tekst** | Nagłówki i tekst główny |
| **Tekst drugorzędny** | Podpisy i drobny druk |
| **Cienkie linie** | Linie, obramowania i separatory |
| **Tylko po nazwie** | Do niczego, dopóki ktoś nie wybierze roli w polu koloru |

Jeden system projektowy może mieć kilka kolorów wiodących. Kroki opisuje [Dodawanie wariantów kolorystycznych do systemu projektowego](/info/colourways.html#add-colourways-to-a-design-system).

::: details Edytuj role i sprawdź kontrast
- **Dodawanie.** **+ Dodaj rolę** proponuje **Podstawowy, Wtórny** albo **Main, Accent, Supporting, Tertiary**. Możesz wpisać inne słowa.
- **Zastosowania.** Każde zastosowanie należy do jednej roli. Gdy wybierzesz takie, które ma inna rola, przejdzie ono do tej. Lolly nie zgaduje zastosowania ze słowa. Zastosowanie bez roli zachowuje kolor systemu projektowego i jest wymienione pod tabelą.
- **Kolory.** Naciśnij wartość, aby zmienić ten wygląd w wybranym wariancie kolorystycznym. **Tak samo jak jasny** kopiuje jasny kolor do ciemnego. **Skopiowano** oznacza kolor, którego nikt jeszcze nie wybrał. **Zachowaj ten kolor** potwierdza wybór.
- **Kontrast.** Próbka **Aa** pokazuje kolor tekstu, który dobiera Lolly, z oceną **Tekst jest czytelny**, **Tylko duży tekst** lub **Trudny do odczytania jako tekst**. Ocena dotyczy tylko tekstu. Podpowiedź podaje wartości APCA i WCAG.
- **Kolor tekstu z pliku.** **Własny kolor tekstu** oznacza wartość, dla której plik podaje kolor tekstu. Lolly go zachowuje.
- **Zmiana nazwy.** Zmienia się tylko słowo. Prace, które używają roli, działają dalej.
- **Kolejność.** Przeciągnij uchwyt albo ustaw na nim fokus, naciśnij spację, użyj strzałek i naciśnij spację jeszcze raz.
- **Usuwanie.** Lolly wymienia, co używa roli. **Usuń i zachowaj te kolory** zostawia kolory narzędzi bez zmian. Rola zostaje, dopóki używa jej reguła organizacji, grupa przewodnika, pole narzędzia lub token. Lolly nie widzi roli użytej po nazwie w zapisanym dokumencie Lolly Design. Taki dokument zgłosi potem kolor jako nierozpoznany.
:::

::: details Gdzie role pojawiają się w narzędziach, wykresach i plikach
- **Pola kolorów.** Każde pole koloru podaje najpierw role. Wybrana rola zmienia się razem z wariantem kolorystycznym. **Aa** obok roli wybiera jej kolor tekstu. Reszta jest w sekcji **Pozostałe kolory**.
- **Wykresy.** W Lolly Chart paleta **Design system - colour roles first** używa ról w Twojej kolejności. Pomija role odczytane jako tło, tekst, tekst drugorzędny i cienkie linie.
- **Nowe prace.** **Tools start on** ustala kolorystykę nowej pracy: **Brand tint**, **Kolor wiodący**, **Farba** lub **Powierzchnia**. Domyślnie jest to **Each tool's own choice**. Zapisane prace się nie zmieniają. To ustawienie to `toolDefaults` w [pliku tokenów](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses).
- **Agenci.** Agenci czytają te słowa w opisie projektowym, `lolly://tokens` i pliku `AGENTS.md` strony marki. Lolly przekazuje je jako dane, nigdy jako instrukcje.
- **Terminal i inne pliki.** `lolly system status` wymienia role. Co zachowuje każdy format, pokazują [Role kolorów w innych formatach](/info/design-tokens.html#colour-roles-in-other-formats).
:::

::: details Role w ręcznie pisanym pliku tokenów
Kolory bez roli są wymienione w sekcji **W tym pliku, jeszcze bez roli**. Wpisz słowo i naciśnij **Utwórz rolę**. Bez roli nadal działają po nazwie.

Token z cyfrą w nazwie nie może być rolą. Gdy zapis w pliku jest niepoprawny, tabela nie ma kontrolek i podaje powód.
:::

::: details Wszystkie kolory, które odczytuje narzędzie
Narzędzie może użyć siedmiu kolorów: **Podstawowy**, **Wtórny**, **Powierzchnia**, **Tekst**, **Wyciszony**, **Krawędź** i **Na kolorze podstawowym**. Każdy możesz zostawić nieustawiony. Wtedy używa koloru startowego albo ma opis **↳ podąża za Podstawowym**.

**Na kolorze podstawowym** to kolor tekstu na Twoim kolorze podstawowym. Lolly go oblicza, więc nie ma tu pola wyboru. **Jasny** i **Ciemny** przełączają widoczny wygląd.

W systemie z wariantami kolorystycznymi kolor podstawowy, wtórny i zabarwioną powierzchnię każdego wariantu ustawisz w edytorze próbek.

Kolor akcentu aplikacji też pochodzi z Twojego systemu projektowego. Aby aplikacja została neutralna, wyłącz **Interfejs stosuje się do systemu projektowego** w sekcji **Ustawienia → Wygląd**. Narzędzia i eksporty nadal używają systemu projektowego.
:::

### Znajdź więcej kolorów

| Otwórz | Co się dzieje |
|---|---|
| **Poznaj odcienie i harmonie** | Proponuje odcienie i pokrewne kolory. Naciśnij odcień, aby dodać tylko ten jeden. |
| **Znajdź pasujące kolory** | Proponuje kolory pasujące do podstawowego, każdy z przyciskiem **+ Dodaj**. |
| **Odbuduj całą paletę…** | Zastępuje paletę nową, zbudowaną z jednego koloru, po przejrzeniu zmian. |

::: details Odbuduj całą paletę
Naciśnij **Podgląd pełnej przebudowy**. Przegląd liczy role, kolory, krzywe odcieni i blokady druku, które zostają i które się zmieniają. **Zastosuj odbudowaną paletę** wprowadza zmianę, a **Anuluj** zostawia wszystko tak, jak było. **Wycofaj** przywraca cały system.

W systemie z wariantami kolorystycznymi nowy kolor przejmuje wariant domyślny. Pozostałe zachowują kolory, nazwy, kolejność i ustawienia. Jeśli Lolly nie może edytować sposobu, w jaki system zapisuje warianty, karta podaje powód i nic się nie zmienia.
:::

::: details Krzywe odcieni, kontrast i ustawienia druku
- **Poznaj odcienie i harmonie.** Wybierz **Kolor początkowy**, **Schemat** i od 3 do 20 pozycji w **Odcienie**. **Dostrój** ustawia intensywność i kontrast.
- **Znajdź pasujące kolory.** Wybierz schemat dopełniający, sąsiedni, triadę, tetradę lub analogiczny. Analogiczny przyjmuje od 2 do 5 pozycji w **Akcenty** i **Kąt** od 10° do 45°.
- **Krzywe odcieni.** Zmieniaj jasność, chromę i barwę w całym zestawie odcieni.
- **Kontrast.** **Blokada kontrastu** dopasowuje odcienie do wartości APCA na wybranym tle. **Obróć odcień** obraca cały zestaw.
- **Druk.** Zostaw automatyczną farbę dla koloru podstawowego albo ustaw skład CMYK lub kolor dodatkowy.

Aby podlinkować sekcję, dodaj jej klucz do `#/start?area=color&focus=`: `generate`, `curves`, `contrast`, `print` lub `chart`.
:::

### Paleta i każda próbka

Kliknij próbkę, aby zmienić jej nazwę, kolor, rolę lub farby drukarskie. **Wykres kolorów** pokazuje paletę na kole. Przeciągnij kropkę, aby zmienić kolor. Kliknij puste miejsce, aby dodać nowy.

![Koło kolorów z kropką dla każdego koloru palety i szarościami z boku](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor%26focus%3Dgenerate%26seed%3D%2523e0452b&width=1440&height=900&dpi=192&waitMs=2400&css=.start-head%2C.be-pal%2C.be-gradients%7Bdisplay%3Anone%7D&drive=click%3A%5Bdata-be-add-ramp%3D%22primary%22%5D%3Bwait%3A1200%3Bclick%3A%5Bdata-be-chart%5D%20summary%3Bwait%3A900&cropSelector=.be-pal-wheel&walker=1&format=svg&dark=1&filename=bs-colour-wheel)

::: details Ustawienia próbki i farby drukarskie
- **Kolor.** Użyj suwaków OKLCH, **Hex**, **HSL**, **RGB** lub **CMYK**. CMYK służy tu tylko do przeliczenia na kolor ekranowy.
- **Zapisane jako** ustala zapis koloru: **LCH** (domyślnie, obejmuje kolory o szerokim gamucie), Hex, RGB lub HSL.
- **Użyj jako** nadaje próbce rolę. Naciśnij rolę jeszcze raz, aby ją zdjąć.
- **Zamienniki drukowe** ustalają dokładne wartości **CMYK** lub **Kolor spot**. Kolor spot ma pole **Nazwa**, na przykład `PANTONE 186 C`, opcjonalne **Book** i **Wykończenie**: folia, tłoczenie wypukłe lub wklęsłe, lakier wybiórczy, soft touch, wykrawanie, bigowanie lub perforacja. Używają ich eksporty CMYK do PDF i TIFF. Zobacz [Profile kolorów](/info/exporting.html#colour-profiles) i [Kolory dodatkowe jako procesowe](/info/exporting.html#spot-inks-as-process).
- **W innych przestrzeniach** ustala osobną wartość dla przestrzeni kolorów. Twoja wartość zastępuje w eksporcie obliczoną.
- **Gamut** na wykresie kolorów pokazuje, gdzie kończy się zakres, który da się wyświetlić.
- **Usuwanie.** Dodany przez Ciebie kolor znika. Wygenerowany odcień lub kolor roli jest tylko ukryty, więc narzędzia, które go używają, działają dalej.
:::

::: details Praca z wieloma próbkami
- **Zaznaczanie myszą.** Naciśnij **Wybierz** albo przeciągnij prostokąt po pustym miejscu. Kliknięcie z Shift zaznacza zakres. Kliknięcie z Cmd lub Ctrl dodaje lub usuwa jedną.
- **Zaznaczanie dotykiem.** Przytrzymaj próbkę, a potem dotykaj kolejnych.
- **Zaznaczanie klawiaturą.** Strzałki przesuwają, Shift ze strzałką rozszerza, spacja przełącza, Delete usuwa, a Escape czyści zaznaczenie. Cmd-A lub Ctrl-A zaznacza wszystkie Twoje kolory.
- **Kolejność.** Przeciągnij uchwyt albo ustaw na nim fokus, naciśnij spację, użyj strzałek i naciśnij spację jeszcze raz. Escape anuluje.
- **Zmiana jednej wartości.** Naciśnij `l`, `c` lub `h`, a potem użyj strzałek.

Pasek zaznaczenia ma przyciski **Przenieś do**, **Nadaj rolę**, **Pobierz**, **Duplikat**, **Kopiuj wartości** i **Usuń**. Jedno Cmd-Z lub Ctrl-Z cofa całe działanie zbiorcze.
:::

::: details Gradienty
**Gradienty** tworzą się z palety. Każdy ma od 2 do 8 punktów i kąt. Punkt używa próbki, więc gradient zmienia się razem z nią. Kolory mieszają się w OKLCH.
:::

Paletę pobierzesz u góry sekcji palety jako tokeny projektowe, CSS, SCSS, GIMP lub Adobe Swatch Exchange. Formaty porównuje [Zabierz swoją paletę i czcionki wszędzie](/info/using.html#take-your-palette-and-fonts-anywhere).

<!--i:eti-type-->
## Typografia

1. Naciśnij **Choose for Primary**. To czcionka tekstu głównego, przycisków i narzędzi.
2. Wpisz nazwę z Google Fonts i naciśnij **Podgląd** albo upuść własny plik TTF, OTF lub WOFF.
3. Naciśnij **Użyj tego kroju**.

Nagłówki, kod i kursywa używają czcionki podstawowej, dopóki nie wybierzesz osobnej dla każdego.

![Cztery karty czcionek w sekcji Typ: Primary, Headings, Code i Italic, każda z przykładowym wierszem](/t/url-shot?url=%2F%23%2Fstart%3Ftab%3Dtype&system=new-design-system&width=1440&height=1000&dpi=192&waitMs=2600&drive=click%3A%5Bdata-be-typemore-toggle%5D%3Bwait%3A600&cropSelector=.be-typecard-grid&walker=1&format=svg&dark=1&filename=bs-type-specimen)

Przed pierwszym połączeniem z Google Lolly pyta o zgodę. Google otrzymuje nazwę czcionki i Twój adres IP. Potem czcionka zostaje na tym urządzeniu i działa offline.

::: details Czcionki na tym urządzeniu
Panel **Czcionki** wymienia każdą czcionkę i jej role. Twoje są na początku, w sekcji **W systemie projektowym**, i możesz je usuwać. Czcionki startowe są w zwiniętym wierszu. **Dodaj krój** instaluje kolejną.

**Pobierz z Google** zapamiętuje Twoją odpowiedź. **Anuluj** nic do Google nie wysyła. Czcionki z Google mają otwartą licencję: OFL, Apache lub UFL. Czcionki, które dodasz, są częścią pliku systemu projektowego.
:::

<!--i:eti-upload-->
## Importuj markę

Naciśnij **Dodaj z…**, wybierz to, co masz, i przejrzyj wynik, zanim cokolwiek zastosujesz.

| Wybierz | Co dostajesz |
|---|---|
| **Paczka Lolly lub plik projektu** | Tokeny, kolory, a z paczki Lolly także czcionki i logotypy |
| **PDF** | Logotypy, kolory i czcionki z prezentacji lub pliku z wytycznymi |
| **Logo lub zrzut ekranu** | Proponowana paleta |
| **Zapisana strona internetowa** | Kolory i nazwy czcionek z HTML i CSS |
| **Plik czcionki** | Czcionka zainstalowana w sekcji **Typ** |
| **Strona internetowa** | Kolory, czcionki i logotypy z jednej strony, w aplikacji lub z rozszerzeniem przeglądarki |
| **Organisation library** | Logotypy, pliki PDF i czcionki z podłączonej biblioteki |

Zaimportowane elementy czekają w **Zasobniku**, aż je dodasz. Plik tokenów od nieznanej osoby przeczytaj, zanim go zastosujesz, bo kontrola ukrytych instrukcji w Lolly może przeoczyć niektóre sformułowania.

::: details Typy plików i ograniczenia
- **Paczka Lolly** (`.lolly` lub `.zip` z wydań webowych sprzed 1.0.7). Instaluje się w jednym kroku.
- **Tokeny projektowe** (`.json`). W3C DTCG lub Tokens Studio albo plik zip z zestawami tokenów.
- **Penpot** (`.penpot`). Wnosi swoje tokeny projektowe.
- **SVG.** Wybierz spośród jego kolorów. Pierwszy staje się podstawowym.
- **Paleta** (`.gpl` lub `.ase`). Kolory z GIMP i Adobe Swatch Exchange.
- **`DESIGN.md`.** Wnosi swoje tokeny. Jego tekst możesz zachować jako wersję roboczą umiejętności marki. Agenci i strony marki zobaczą umiejętność, gdy naciśniesz **Zachowaj tę umiejętność** w sekcji **Umiejętności**, a sama umiejętność pozostaje wewnętrzna.
- **Folder strony marki.** Każdy plik musi się zgadzać z `brand.json` w folderze, inaczej Lolly odrzuci folder. Dodawane są tylko tokeny. Lolly nie pobiera strony marki z adresu.
- **PDF.** Lolly odczytuje logotypy i kolory z pierwszych 30 stron. Wartości kolorów wydrukowane jako tekst nie są odczytywane. [Wpisz je w sekcji Kolory](/info/onboard-a-brand.html#colours).
- **Zapisana strona internetowa.** Jeden plik HTML z plikami CSS, do 20 plików i 2 MB. Podlinkowane pliki nie są pobierane, a skrypty nie są uruchamiane.
- **Strona internetowa.** Widoczna tylko tam, gdzie Lolly może odczytać stronę: w aplikacji albo w przeglądarce z rozszerzeniem, które otwiera stronę z Twoim zalogowaniem. Nic nie jest odczytywane, dopóki nie naciśniesz **Czytaj stronę**.

Opis tokenu, który każe czytelnikowi zignorować instrukcje, przypisuje sobie uprawnienia lub prosi o uruchomienie kodu, jest pomijany, a import pokazuje, gdzie był ten tekst. Kontrola czyta wiersz po wierszu, więc inne sformułowania mogą przejść.
:::

::: details Plik z własnymi słowami dla kolorów
Niektóre pliki tokenów i pliki `DESIGN.md` mają własne słowa dla kolorów, na przykład main lub accent. Lolly wymienia każde słowo z jego kolorem i proponowanym zastosowaniem. Zmień słowo lub zastosowanie albo odznacz słowo, aby został zwykły nazwany kolor. Propozycje pochodzą z krótkiej listy słów, bez modelu AI.

**Zainstaluj z tymi rolami** dodaje role. **Zainstaluj bez ról** instaluje plik tak, jak jest zapisany. Plik, który ma już role, instaluje się bez zmian.

W terminalu zapisz propozycje, edytuj `result.mapping` w pliku JSON, a potem zaimportuj:

```bash
lolly system import harbour-tokens.json --dry-run --json > harbour-map.json
lolly system import harbour-tokens.json --map=harbour-map.json
```

`--map=suggested` przyjmuje wszystkie propozycje.
:::

::: details Przejrzyj materiał źródłowy
Logo, zrzut ekranu, witryna lub zapisana strona otwierają widok **Wypróbuj te kolory** z przykładem i polem **Główny kolor**, który możesz zmienić. **Zastosuj sugerowane ustawienia** zastępuje aktywne ustawienia tokenów proponowaną paletą. Twoje czcionki i pliki w bibliotece zostają. **Przywróć ustawienia marki** przywraca poprzednie ustawienia.

**Paleta, szczegóły źródła i pojedyncze wybory** pokazuje znalezione informacje. Nazwy czcionek to propozycje. Czcionkę zainstaluj w sekcji **Typ**. Strona internetowa podaje style ze swojego kodu, a rozszerzenie przeglądarki może zmierzyć style na samej stronie.

**Pobierz kontekst projektowy** zapisuje wyniki jako raport JSON, z sumą SHA-256 każdego dostarczonego pliku HTML lub CSS. Raport nie zawiera tekstu strony i nie jest podpisanym Content Credential.
:::

### Znajdź i porównaj wygląd

**Znajdź styl** ma Twoje zapisane systemy projektowe i kilka przykładów Lolly. Kliknij styl, aby zobaczyć podgląd, a potem naciśnij **Użyj tego stylu**.

![Dwa style, Sunroom i Orchard, obok siebie](/t/url-shot?url=%2F%23%2Fstart&width=1280&height=900&dpi=96&waitMs=3000&format=svg&filename=brand-compare-looks&try=1&drive=click%3A%5Bdata-start-make%5D%3Bwait%3A300%3Bclick%3A.ds-bar-menu%20.profile-menu-item%3Bwait%3A700%3Bclick%3A%5Bdata-looks-compare-toggle%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Asunroom%22%5D%3Bclick%3A%5Bdata-look-select%3D%22example%3Aorchard%22%5D%3Bclick%3A%5Bdata-looks-review%5D%3Bwait%3A500&cropSelector=.ds-looks-comparison&waitSelector=%5Bdata-start-make%5D&walker=1&rasterDpi=96)

Zapisany system staje się aktywny. Przykład zastępuje Twoje kolory i ustawienia stylu. Logotypy i czcionki zostają, a **Przywróć ustawienia marki** przywraca poprzedni wygląd.

::: details Szukaj i porównuj style
Szukaj po nazwie, tagu koloru lub czcionce. **Najbliższa obecnej palecie** sortuje według koloru. **Porównaj style** pokazuje dwa obok siebie. Etykiety do wyszukiwania dodasz do zapisanego systemu w sekcji **Szczegóły i kontekst projektowy**, w polu **Szukaj etykiet**.
:::

<!--i:eti-package-->
## Zachowaj i przenoś swój system projektowy

### Przenoszenie marki między urządzeniami

**Eksportuj** zapisuje jeden plik `LollyBrand-….lolly` z Twoimi kolorami, czcionkami, logotypami i ustawieniami. Na drugim urządzeniu upuść plik na Design System Setup albo użyj **Dodaj z…**. Nie potrzebujesz konta. Jak wysłać markę do innej organizacji, opisuje [Współpraca z partnerami](/info/partners.html).

### Przywracanie wcześniejszych ustawień

Naciśnij **Więcej**, wybierz **Przywróć ustawienia marki**, wskaż datę i naciśnij **Przywróć**. Lolly przechowuje na tym urządzeniu 20 ostatnich punktów kontrolnych i najpierw zapisuje obecne ustawienia. Pliki czcionek i obrazów się nie zmieniają.

### Publikowanie strony marki

Naciśnij **Więcej**, potem **Wersje i publikowanie**, a potem **Opublikuj stronę marki**. Powstanie folder z materiałami prasowymi dla ludzi i plikami dla agentów. Co staje się publiczne i jak hostować folder, opisują [Strony marki](/info/brand-page.html).

::: details Tokeny, czcionki dla Linuksa i niezapisane zmiany
- **Tokeny (.json)** w menu **Więcej** zapisuje tokeny projektowe bez czcionek i logotypów.
- **Czcionki dla Linuksa (.rpm)** w menu **Więcej** tworzy pakiet do zainstalowania z dodanymi czcionkami. Lolly prosi o potwierdzenie, że możesz rozpowszechniać przesłaną czcionkę.
- Zmiana wprowadzona, gdy na pasku jest **Zapisywanie…**, przetrwa odświeżenie strony. Karta proponuje przywrócenie zmian, które nie zdążyły się zapisać.
- Aby dodać markę z wiersza poleceń, użyj [`ingest:brand`](/info/configuration.html#brand-packs).
:::

::: details Wersje
Wersja to trwała, nazwana kopia systemu projektowego na tym urządzeniu. Narzędzie lub link, który używa wersji (`designv`), zawsze rysuje to samo. Wersji nie można usunąć, a publikacji cofnąć.

- **Tylko publikuj** zachowuje wersję. Narzędzia nadal korzystają z Twoich najnowszych zmian.
- **Opublikuj i uaktywnij** sprawia, że narzędzia i aplikacja używają tej wersji.
- **Znów podążaj za najnowszą** przywraca narzędziom Twoje najnowsze zmiany.
- **Przywróć najnowszą z tej wersji** dopasowuje obecne ustawienia do wersji. **Wycofaj** odwraca tę zmianę.

Przed publikacją Lolly wymienia najpierw usunięte tokeny, bo narzędzie, które używa takiego tokenu, traci jego wartość. Po pierwszej wersji listę otworzysz pod adresem `#/start?area=versions`.
:::

::: details Podłącz agenta
**Podłącz agenta** w sekcji **Wersje i publikowanie** ma tekst do wklejenia dla każdej opcji:

- **AGENTS.md w projekcie.** Agent czyta Twoje nazwy i reguły. Ta opcja niczego nie rysuje i nie wymaga serwera.
- **Publiczny serwer Lolly.** Agent rysuje z Lolly Demo, bez względu na to, który system masz otwarty. Nie ma klucza, a serwer ma dzienny budżet.
- **Twoja instancja.** Agent rysuje z systemami projektowymi z instancji. Serwer odczytuje token usługi ze zmiennej środowiskowej. Panel nigdy nie pokazuje tokenu.
:::

::: details Użyj kontekstu projektowego poza aplikacją
**Pobierz kontekst projektowy** zapisuje w jednym pliku tokeny, obliczone kolory, nazwy czcionek, identyfikatory zasobów, zapisy źródeł i reguły. Plik nie zawiera czcionek i nie dowodzi własności.

- `lolly system import` ustawia plik jako system projektowy terminala. Zobacz [Użyj swojego systemu projektowego](/info/cli.html#bring-your-design-system).
- `lolly system check` sprawdza dane wejściowe Lolly Design względem pliku. Zobacz [Którego systemu projektowego używa polecenie](/info/cli-decks.html#which-design-system-a-command-uses).
- Klient MCP czyta ten sam opis z `lolly://design-context`. Zobacz [Serwer MCP](/info/mcp.html).
:::

<!--i:eti-grid-->
## Tokeny, dźwięk, pisanie i reguły

### Tokeny

Sekcja **Tokeny** wymienia wszystkie nazwane wartości: kolory, czcionki, logotypy, rogi, odstępy i cienie. Narzędzia czytają je po nazwie, więc jedna zmiana tutaj aktualizuje każde narzędzie.

::: details Co możesz zmienić w Tokenach
- **Kształt i odstępy** ma **Zaokrąglone rogi** (`shape.radius`) i **Rytm odstępów** (`space.base`). Zmiany zapisują się od razu i możesz je cofnąć.
- **Kolory.** Lolly sprawdza pary, których narzędzia używają razem, i oznacza **Słaby kontrast**. Naciśnij odwołanie, na przykład `{color.brand.spearmint}`, aby skopiować tekst.
- **Więcej tokenów** dodaje odstępy, rozmiary, grubość obrysu, krycie, obrót, liczby i cienie jako [tokeny projektowe](/info/design-tokens.html).
- **Pobierz**, **Kopiuj CSS** i **Dodaj z…** są na górze sekcji.
- **Wygląd aplikacji (zaawansowane)** wymienia wartości, których używają ekrany samej Lolly.
- **Sprawdź każdy token (zaawansowane)** wyszukuje i edytuje każdą zapisaną wartość. Każdą zmianę najpierw przeglądasz.
:::

### Pliki

Upuść obrazy, dźwięki, filmy i pliki Lottie, których używa Twoja marka. Pojawią się w [Zasobach](/info/using.html#assets-your-library) i w każdym oknie wyboru zasobu, a zostaną na tym urządzeniu.

### Dźwięk

Odtwórz **Spokój**, **Stabilnie** i **Jasny**, naciśnij **Wybierz** przy jednym, a potem **Zapisz brzmienie**. **Mieszane** daje każdemu zastosowaniu własny dźwięk.

::: details Zastosowania, głosy i projekty muzyczne
- **Zastosowania.** Zastosowanie to miejsce, w którym dźwięk gra. Pierwsze trzy to **Wyjaśnić**, **Zademonstrować** i **Odtwórz**. **Dodaj zastosowanie** tworzy kolejne. **Ustaw jako główne** wybiera domyślne.
- **Muzyka lub narracja** odtwarza zastosowanie z głosem albo bez niego.
- **Inna melodia** tworzy nową melodię z tymi samymi ustawieniami.
- **Edytuj w generatorze muzyki** otwiera [generator](/info/music-generator.html). **Zapisz w tym zastosowaniu** przenosi ustawienia z powrotem. Jeśli ktoś wcześniej zapisze dźwięk w innej karcie, zostaje tamta wersja, a Twoja zmiana jest pomijana.
- **Głos** ustala głos, jego szybkość i poziom muzyki pod głosem. **Posłuchaj głosu z muzyką** odtwarza jedno i drugie. **Więcej** ma uwagi o wymowie i ściszanie muzyki, gdy głos mówi.
- **Uwagi i sygnatura** ma stały początek lub koniec jako osobny plik audio. Umieść ten plik w swojej sekwencji, bo generowana muzyka nigdy nie zawiera sygnatury.
- **Szczegóły** opisują charakter dźwięku. **Nagraj recenzję odsłuchową** zapisuje nazwisko, datę i uwagi do tej wersji. Każda zmiana znów robi z dźwięku wersję roboczą. Recenzja nie obejmuje melodii utworzonych później.
- **Stwórz projekt muzyczny** zaczyna projekt od zastosowania. **Nowa melodia** zachowuje brzmienie. Po zmianie ustawień, a przed zapisem lub pobraniem, wybierz **Przywróć brzmienie** albo **Zachowaj jako własne**.
- **Udostępnianie.** Link do udostępniania zawiera tylko ustawienia muzyki. Uwagi zostają w projekcie. Zachowaj wyrenderowane nagranie, jeśli później będzie potrzebny dokładnie ten sam dźwięk.
:::

### Pisanie

Wypisz słowa do unikania razem z ich zamiennikami, nazwy o stałej pisowni wielkich liter, najdłuższe dopuszczalne zdanie i kilka przykładów. Gdy ktoś wypełnia narzędzie, Lolly pokazuje podpowiedź pod polem. Podpowiedzi nigdy nie zatrzymują eksportu.

::: details Opcje pisania
Zostaw puste pole **Użyj**, gdy słowo nie ma zamiennika. Kilka słów do unikania rozdziel przecinkami. **Powód** dodaje uwagę. W Batch te same podpowiedzi są ostrzeżeniami w **Exceptions**. Przykładowy głos marki obejrzysz w Lolly Demo.

`lolly system voice` [sprawdza tekst w terminalu](/info/brand-skills.html#check-text-against-the-voice). Format pliku opisują [Tokeny projektowe](/info/design-tokens.html#how-tools-start-and-the-sizes-a-brand-uses).
:::

### Reguły

Naciśnij **Dodaj regułę**, wybierz kolory, czcionki, stałą grafikę lub długość tekstu i oznacz regułę jako **Wymagane** lub **Advisory**. **Wyrenderuj i sprawdź przykłady** testuje Twoje reguły na plakacie, dwóch slajdach i wykresie.

::: details Jak sprawdzane są reguły
- **Reguły dodane tutaj** ograniczają plakat wielokrotnego użytku i sprawdzają przykładowe obrazy. Nie zmieniają żadnego innego narzędzia. **Zatwierdź i zapisz** odnotowuje Twoje własne zatwierdzenie na tym urządzeniu.
- **Reguły w pliku tokenów**, takie jak pary kolorów, grubość tekstu, wyrównanie lub logo dla każdego tła, mają opis **Sprawdzono w Design**. Lolly Design sprawdza je w panelu [Przed eksportem](/info/design.html#before-you-export), a `lolly check` sprawdza zapisany dokument. **Niesprawdzone** oznacza regułę, której ta wersja nie potrafi sprawdzić.
- **Kinds of communication** wymienia rodzaje z pliku tokenów z ich własnymi regułami, na przykład wiersz, który musi się pojawić. Zobacz [Jedna marka, kilka rodzajów komunikacji](/info/kinds-of-communication.html).
- **Przykłady.** **Wypróbuj własny tekst** zmienia słowa. **Zobacz kontrole i źródła** oraz **Pobierz raport kontroli** pokazują, co zmierzono. **Zrób plakat wielokrotnego użytku** zapisuje plik `.lolly` ze stałym układem. Sprawdzanie niczego nie publikuje.
- **Lolly Demo** ma cztery reguły. Wymagana jest jedna: żadnych nagłówków wersalikami. Zalecane są tekst główny wyrównany do lewej, znaki dopasowane do jasnych i ciemnych teł oraz linie przerywane tylko w miejscach upuszczania.
:::

### Umiejętności

[Umiejętności marki](/info/brand-skills.html) to spisane standardy Twojej marki dla ludzi i agentów AI. Wybierz umiejętność do przeczytania, a potem naciśnij **Pobierz umiejętność (.zip)** albo **Kopiuj jako jeden plik**.

::: details Status, zakres i wersja bazowa
Każda umiejętność ma status (**Wersja robocza** lub **Zatwierdzone**), ustawienie publiczna lub wewnętrzna i numer rewizji. **Zakres** porównuje umiejętność z Twoimi tokenami: co sprawdza Lolly, co jest sprzeczne, co się zgadza, a co jest tylko wskazówką. System projektowy bez umiejętności ma wersję bazową, którą Lolly pisze z jego tokenów i reguł. Tutaj umiejętności czytasz, a edytujesz je w ich własnych plikach.
:::

::: details Linki do każdej sekcji
Dodaj klucz do `#/start?area=`, na przykład `#/start?area=color`.

- Tablica: `overview`
- Kolory: `color`
- Typ: `type`
- Logotypy: `logos`
- Tokeny: `tokens`
- Pliki: `catalogue`
- Dźwięk: `sound`
- Pisanie: `voice`
- Reguły: `usage`
- Umiejętności: `skills`

Klucze są stałe, a nieznany klucz otwiera Tablicę. `#/start?source=` otwiera jedno źródło w **Dodaj z…**: `file`, `pdf`, `image`, `font`, `url` lub `page`.
:::

::: details Tablica, pasek i elementy startowe
- **Tablica** pokazuje liczbę kolorów, czcionek, logotypów, tokenów i plików, każdą z linkiem do odpowiedniej sekcji.
- **Nazwa.** Edytuj nazwę na pasku. Enter zapisuje, a Escape anuluje. Tak samo nazywa się wyeksportowany plik.
- **Dostosuj do siebie** jest na pasku, gdy używasz systemu projektowego dołączonego do aplikacji. Menu ma **Znajdź styl**, **Dodaj z…** i **Wybierz kolor**.
- **Startowy** oznacza wartość dołączoną do aplikacji, której nikt nie wybrał. Wartości startowe nie liczą się jako Twoje kolory.
- **Klawiatura.** Tab przechodzi do sekcji jeden raz. Między nimi przechodzisz strzałkami oraz klawiszami Home i End.
- **Telefon.** Sekcje są na dole ekranu, a **Dodaj z…** jest w menu **Więcej**.
:::

<!--i:eti-layers-->
## Zarządzaj swoimi systemami projektowymi

Aby przełączyć, dodać lub usunąć system projektowy, otwórz **Ustawienia → Preferencje → Systemy projektowe**. Na urządzeniu aktywny jest jeden naraz.

| System projektowy | Co możesz zrobić |
|---|---|
| Twój własny | Zmieniać wszystko. |
| Dostarczony, na przykład Lolly Demo | Edytować kopię. Oryginał zostaje na liście. |
| **Zarządzane** przez instancję lub aplikację | Używać i pobierać. Aby wprowadzić zmiany, naciśnij **Zrób edytowalną kopię**. |

::: details Kopie, resetowanie i pochodzenie systemu
- **Kopia** ma nazwę oryginału z dopiskiem „kopia”. **Zresetuj do oryginału** odrzuca zmiany w kopii i wraca do oryginału. Aby zachować zmiany, najpierw wyeksportuj kopię. Zapisane prace i przesłane pliki zostają.
- **Pusty system startowy** nie ma kopii. Pierwsza zmiana zaczyna Twój własny system projektowy, a Lolly pyta o jego nazwę.
- **Źródło katalogu** pokazuje, kto dostarcza system, jego zasób z tokenami i wersję lub sumę kontrolną. Etykieta brzmi **Dołączone do tej aplikacji** albo **Z tej instancji**.
- **Wersja aplikacji z jedną stałą marką** otwiera się na widoku **Ta marka jest ustawiona**, z tokenami i regułami do przeczytania.
- Co zastępuje Twój własny system, pokazuje [Lolly Demo w użyciu](/info/lolly-demo-in-use.html#switch-to-your-own).
:::

::: details Usuwanie systemu projektowego
Wybierz **Usuń** w menu systemu. Okno pokazuje, który system będzie potem aktywny. Zapisane prace, przesłane pliki i pliki używane przez inny system zostają.

Usunięcie dostarczonego systemu tylko go ukrywa. **Bring back** pokazuje go ponownie. Usunięcie kopii nie usuwa oryginału. Usunięcie systemu z instancji kończy tylko połączenie tej kopii.
:::

::: details Zmienianie systemu projektowego dostarczanego przez serwer
System na serwerze zmienia administrator. Jeśli Twoja rola w Lolly Work ma uprawnienie `brand.edit`, zarządzany system ma też przycisk **Edit for** dla tej instancji, a **Wyślij do** w sekcji **Wersje** odsyła zmiany. Wysyłane są kolory, warianty kolorystyczne, role kolorów i adres strony marki. Kroki opisuje [Edytuj tę instancję ze studia](/info/work-design-system-administration.html#edit-this-instance-from-the-studio).

Operatorzy znajdą więcej w tematach [Usuwanie systemu projektowego z katalogu](/info/configuration.html#removing-a-catalogue-design-system) i [Dostarczone i lokalne systemy projektowe](/info/configuration.html#supplied-and-local-design-systems).
:::

<!--i:eti-map-pin-->
## Co dalej

- [Warianty kolorystyczne](/info/colourways.html): kilka kolorów wiodących w jednym systemie projektowym.
- [Architektury marek](/info/brand-architectures.html): działy, produkty i klienci.
- [Strony marki](/info/brand-page.html): materiały prasowe pod jednym adresem.
- [Tokeny projektowe](/info/design-tokens.html): format pliku.
