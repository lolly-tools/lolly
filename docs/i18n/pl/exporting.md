# Wyeksportuj plik

Naciśnij **Eksportuj**, wybierz format i naciśnij **Pobierz**. Lolly tworzy plik na Twoim urządzeniu.

![Plakat z mapą ulic Brisbane w wariancie kolorystycznym Beach, z otwartym obok panelem eksportu: nazwa pliku, format, rozmiar i zapis wariantu kolorystycznego](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3DBrisbane%26view%3D0.35%252C292.5%252C292.5%252C900%252C900%26frame%3Dposter%26heading%3DBrisbane%26subheading%3DForm%252017.07.27%26background%3D%2523f2e1bf%26roadColor%3D%257Bcolor.semantic.secondary%257D%26waterColor%3D%257Bcolor.semantic.primary%257D%26majorRoadWeight%3D5%26minorRoadWeight%3D2%26waterWeight%3D14%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522beach%2522%257D%26filename%3Dform-poster%26options&width=1240&height=800&dpi=192&waitMs=3500&format=svg&walker=1&dark=1&css=%23tool-inputs%7Bdisplay%3Anone%21important%7D%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A.export-protection%20.protection-head%3Bwait%3A400&filename=export-panel)

<!--i:eti-checklist-->
## Eksport w czterech krokach

::: steps
- <!--i:eti-upload--> **Naciśnij Eksportuj** To lewa połowa przycisku **Eksportuj | Zapisz**. Na telefonie to przycisk **Eksportuj**.
- <!--i:eti-file--> **[Wybierz format](#pick-a-format)** Menu jest obok nazwy pliku.
- <!--i:eti-crop--> **[Ustaw rozmiar](#size-and-print-units)** Na ekran użyj pikseli, a do druku milimetrów.
- <!--i:eti-download--> **Naciśnij Pobierz** Potem [znajdź plik](/info/find-your-work.html#find-a-file-you-downloaded) wśród pobranych.
:::

Otwórz jeden z tych przykładów i wyeksportuj kopię.

::: try doors-post business-card build-week
:::

<!--i:eti-file-->
## Wybierz format

| Do czego | Wybierz |
|---|---|
| Ekran, wiadomość lub slajd | **PNG** |
| Strona lub cokolwiek do druku | **PDF** |
| Logo, które ma być ostre w każdym rozmiarze | **SVG** |

::: figure exporting-format-chooser
Formaty do różnych zastosowań.
:::

::: details Wszystkie formaty i ich zastosowanie
- **PNG**, **JPG**: obraz do każdej aplikacji. Pliki JPG są mniejsze, a PNG nie traci jakości
- **WebP**, **AVIF**: mniejszy obraz na stronę internetową
- **SVG**: logo lub rysunek w dowolnym rozmiarze. Efekt, którego SVG nie narysuje, trafia do pliku jako obraz
- **EMF**: rysunek do PowerPointa, Worda lub Rysunków Google, z tekstem, który możesz edytować
- **EPS**, **EPS (CMYK)**: rysunek do Illustratora lub dla drukarni
- **DXF**: linie cięcia dla wycinarki laserowej, plotera do folii lub maszyny CNC
- **PDF**: strona, która drukuje się w prawdziwym rozmiarze
- **Print PDF**, **Print TIFF**: pliki CMYK dla drukarni
- **PowerPoint**, **Word**, **OpenDocument**: slajdy i dokumenty, które inni mogą edytować
- **Penpot**, **InDesign IDML (static subset)**: układ do otwarcia w Penpot lub InDesign
- **MP4**, **WebM**: wideo
- **GIF**, **APNG**, **Animowany WebP**: ruchomy obraz bez dźwięku
- **Animated SVG**: ruchomy rysunek, który zapętla się w dowolnym rozmiarze (Lottie Ad)
- **dotLottie**, **Premiere XML + media**: oś czasu Lolly Design dla narzędzi Lottie lub Premiere
- **MP3**, **WAV**, **M4A**, **Opus**: dźwięk bez obrazu
- **SRT**, **VTT**: napisy do odtwarzacza wideo
- **TTML**, **SCC**: [napisy telewizyjne](#broadcast-captions)
- **HTML**: e-mail, podpis e-mail, strona internetowa lub animacja odtwarzana w przeglądarce
- **MD**, **TXT**: zwykły tekst
- **ICS**, **VCF**: wydarzenie w kalendarzu lub wizytówka kontaktu
- **CSV**, **JSON**: dane do ponownego użycia
- **SCORM (LMS)**: [szkolenie](#scorm-course-packages)
- **ICO**: favicona lub ikona aplikacji w kilku rozmiarach
- **ZIP**: kilka plików razem, na przykład [e-mail z obrazami](/info/create/email.html)

Kartę każdego formatu ma strona [Wszystkie formaty, które Lolly otwiera i tworzy](/info/formats.html).
:::

::: details Tekst w innym języku
Gdy czcionka z Twojego systemu projektowego ma potrzebne litery, SVG i PDF rysują je jako kontury. Gdy nie ma ich żadna, Lolly używa [czcionki zastępczej](/info/fallback-fonts.html), a panel eksportu pokazuje której.

Tekst, którego nie obejmuje żadna czcionka, staje się obrazem w PDF, EPS lub WMF i nie da się go zaznaczyć ani wyszukać. W SVG słowa zostają żywym tekstem. Panel eksportu wymienia te pisma. Aby słowa zostały tekstem wektorowym, dodaj czcionkę z tymi literami.
:::

::: details Narzędzie wewnątrz projektu
Pole obrazu w Lolly Design może pokazywać inne narzędzie, na przykład wykres. W SVG i PDF wykres zostaje wektorem, a w PNG, JPG i WebP staje się pikselami. Pliki HTML, Markdown i TXT pomijają osadzone narzędzie.
:::

### Przezroczystość

Zaznacz **Przezroczyste tło** w panelu eksportu. PNG, WebP, AVIF, SVG, APNG i Animowany WebP zachowują przezroczystość, a GIF ma twardą krawędź. JPG i PDF zawsze mają tło.

<!--i:eti-crop-->
## Rozmiar i jednostki druku

Ustaw szerokość, wysokość i jednostkę. Przy `mm`, `cm`, `in`, `pt` lub `pc` ustawiasz też **DPI**, które zaczyna od 300. Oto strona A4:

![Wiersz wymiarów ustawiony na 210 na 297 mm, z polem DPI widocznym dzięki wybraniu jednostki fizycznej](/t/url-shot?url=%2F%23%2Ftool%2Fqr-code%3Furl%3Dhttps%3A%2F%2Flolly.tools%26w%3D210%26h%3D297%26unit%3Dmm%26format%3Dpdf%26options&width=1440&height=900&dpi=192&waitMs=2000&format=svg&cropSelector=.export-dims&walker=1&dark=1&filename=exp-export-dims)

Aby obraz miał więcej szczegółów, zwiększ szerokość i wysokość albo DPI.

::: details Co każdy format robi z rozmiarem druku
- **PDF:** strona dokładnie w tym rozmiarze.
- **PNG, JPG, WebP i TIFF:** liczba pikseli dla tego rozmiaru przy ustawionym DPI, z rozdzielczością zapisaną w pliku.
- **SVG:** jednostka druku z viewBox w pikselach.

Narzędzie bez pól rozmiaru eksportuje we własnym rozmiarze w pikselach.
:::

<!--i:eti-stamp-->
## Druk

Drukarka biurowa potrzebuje formatu **PDF**. Drukarnia potrzebuje **Print PDF**, czyli CMYK. Zaznacz **Marks & bleed**, aby dodać spad, znaczniki cięcia i pasek kolorów, i ustaw spad w milimetrach.

::: details Profile drukarskie, czarna farba i znaczniki
**Profil** ustala standard druku. Domyślny jest **Coated FOGRA39**, a w tym samym menu są FOGRA51, SWOP i GRACoL. Kolor systemu projektowego z własnymi wartościami farb je zachowuje. Pozostałe kolory są przeliczane przez profil FOGRA39 w Lolly albo przez Twój własny, gdy wybierzesz jego wiersz **Embed**. FOGRA51, SWOP i GRACoL używają standardowego przeliczenia.

Szarości i czerń drukują się tylko z czarnej formy, więc drobny tekst wychodzi czysto. Czarny tekst nadrukowuje się na kolor pod spodem, więc drobne przesunięcie w maszynie nie zostawia białej krawędzi.

**Print TIFF** to piksele CMYK dla drukarni, która prosi o TIFF. Print TIFF i **EPS (CMYK)** używają tego samego profilu drukarskiego.

**Szczegóły odcisku** drukują na marginesie datę, narzędzie i Twoje nazwisko. Nazwisko zapisane literami, których nie ma czcionka marginesu, na przykład arabskimi lub chińskimi, jest rysowane jako obraz.
:::

::: details Wielostronicowe pliki PDF i materiały z notatkami
Booklet i podobne narzędzia tworzą PDF z okładką, tyloma stronami, ile potrzebuje treść, i tylną okładką, w formacie A4, US Letter lub A5. Te pliki są w RGB i nie mają znaczników cięcia ani spadu. W Lolly Design zaznacz **Materiał z notatkami**, aby każdy slajd dostał pionową stronę ze swoimi notatkami prelegenta.
:::

::: details Kolory dodatkowe jako procesowe
System projektowy może przypisać kolorowi farbę dodatkową, na przykład Pantone lub HLC. **Print PDF** drukuje taki kolor z osobnej formy. W Lolly Demo farbę dodatkową ma każdy kolor oprócz Sugar, Daylight i Void.

Jeśli potrzebujesz pliku czterokolorowego, zaznacz **Drukuj kolory dodatkowe jako procesowe** na karcie **Profil**. Każdy kolor dodatkowy drukuje się wtedy z cyjanu, magenty, żółtego i czarnego, według wartości CMYK z systemu projektowego. Kolor bez wartości CMYK jest przeliczany przez profil drukarski. Pole jest domyślnie wyłączone. Pojawia się tylko dla **Print PDF** i tylko wtedy, gdy system projektowy ma kolor dodatkowy.

Wykończenie, na przykład folia, tłoczenie, lakier wybiórczy lub wykrawanie, zachowuje osobną formę także przy zaznaczonym polu.

**Print TIFF** i **EPS (CMYK)** nie mają form dla kolorów dodatkowych, więc każda farba drukuje się jako procesowa. Wykończenie drukuje się w tych plikach jako czarny kształt, a karta **Przed eksportem** zgłasza błąd.

W linku użyj `_spots=process`. W wierszu poleceń użyj `--spots=process`. [Więcej o _spots](/info/url-parameters.html#more-on-profile-and-spots)
:::

::: details Wykończenie na podstawie grafiki
Karta **Wykończenie** dodaje do **Print PDF** formę dla folii, lakieru UV, tłoczenia wypukłego, wklęsłego lub powłoki soft touch. Wybierz wykończenie, a potem całą grafikę, jej jasne obszary, ciemne obszary albo jeden kolor. **Próg** ustala jasność, od której zaczyna się forma, od 0 (czarny) do 100 (biały). Przy jednym kolorze wyższy próg obejmuje więcej podobnych kolorów.

Grafika drukuje się bez zmian, a forma jest nadrukowana na wierzchu. Drukarnia, która nie może jej użyć, widzi w tym miejscu pełną czerń. Forma wchodzi na spad i pomija przezroczyste części grafiki. Gdy żadna część grafiki nie pasuje, plik nie ma formy wykończenia.

Na początku karta ma wartość **Brak**. System projektowy też może oznaczyć kolor jako wykończenie, a jeden plik może mieć oba. Narzędzie Finish Preview pokazuje wykończenie na obrazie, zanim zamówisz druk.

W linku użyj `_finish=foil:dark:50`. Wszystkie opcje ma strona [Pliki gotowe do druku](/info/url-export.html#print-ready-output).
:::

::: details Kontrole przed eksportem i po nim
**Przed eksportem** to karta na dole panelu. Pokazuje rozmiar i spad, pokrycie farbą, liczbę form i liczbę stron. Nigdy nie blokuje eksportu. Lolly Design zawsze pokazuje tę kartę, z [własnymi kontrolami](/info/design.html#before-you-export). Kontrole druku włączysz przez **Preflight druku** w sekcji **Ustawienia → Dodatkowe opcje**. Domyślnie jest wyłączony, a wdrożenie Lolly Work może włączyć go swoim członkom.

**Po eksporcie** Lolly odczytuje gotowy plik i porównuje go z Twoimi wyborami: format, rozmiar, długość, przezroczystość, CMYK, HDR, Content Credentials i hasło. Panel wymienia każdą różnicę. Wiersz poleceń zapisuje pełną listę z [`--export-report`](/info/cli-rendering.html).

`lolly preflight` [liczy formy i sprawdza zlecenie druku](/info/cli-automation.html#preflight-an-export-lolly-preflight) w terminalu.
:::

::: details Kontrole dostępności PDF z wiersza poleceń
Dla pliku PDF `--export-report` wymienia też 32 kontrole dostępności. Wynik to: zaliczone, niezaliczone, nie dotyczy albo wymaga człowieka. Sześć kontroli zawsze wymaga człowieka: kolejność czytania, kontrast kolorów, migotanie, skrypty, limity czasu i powtarzające się linki.

Lista nie dowodzi, że PDF spełnia PDF/UA ani że da się z niego korzystać z technologiami wspomagającymi. Sprawdź plik czytnikiem ekranu. Plik zabezpieczony hasłem jest oznaczony jako niesprawdzony. Aby sprawdzić otrzymany PDF, upuść plik na [Lolly Verify](/#/verify).
:::

::: details Koszt według cennika
Karta kosztów może obliczyć cenę zlecenia druku z **cennika**, czyli pliku JSON ze stawkami Twojej drukarni. Aplikacja nie ma przycisku do jego wczytania. Pochodzi z katalogu wdrożenia albo z opcjonalnego rozszerzenia, które włącza osoba hostująca Lolly. Bez cennika nie widać żadnej ceny. W wierszu poleceń użyj `--rate-card=<file.json>`.

Każda pozycja to stawka drukarni pomnożona przez liczbę z Lolly, na przykład `4 plate × €35.00`. Przy sumie podano, kto wydał stawki i z jaką datą.

- Gdy jakaś pozycja nie ma ceny, **sumy nie ma**.
- Gdy liczba jest maksymalna, suma częściowa ma dopisek **do**.
- Po wygaśnięciu stawek widzisz tylko liczby, dopóki nie naciśniesz **Użyj tych stawek mimo to**.
- Gdy otwierasz **link**, ceny są ukryte, dopóki nie poprosisz o nie na tym urządzeniu.

Karta nie jest częścią pliku, a wycenę może podać tylko Twoja drukarnia.
:::

<!--i:eti-pen-->
## Pliki, które pozostają edytowalne w innych aplikacjach

### PowerPoint (PPTX)

Lolly Design, Lolly Chart, Lolly Doc Studio, Agenda i inne narzędzia eksportują do PowerPointa, po jednym slajdzie na stronę. Inna osoba może edytować tekst i kształty oraz wyjąć obrazy.

![Panel eksportu z wybranym PowerPoint: jeden slajd na stronę, tekst i kształty pozostają edytowalne](/t/url-shot?url=%2F%23%2Ftool%2Fdeck-studio%3Foptions&width=1440&height=900&dpi=192&waitMs=2500&drive=click%3A%5Bdata-fmt-trigger%5D%3Bwait%3A400%3Bclick%3A%5Bdata-fmt%3D%22pptx%22%5D%3Bwait%3A800&cropSelector=.export-popup&walker=1&format=svg&dark=1&filename=exp-pptx)

::: details Co można edytować w PowerPoincie
- **Tekst** staje się polami tekstowymi z tą samą czcionką, rozmiarem, kolorem, grubością i wyrównaniem.
- **Logotypy i ikony** są obrazami SVG. Aby je edytować, w PowerPoincie wybierz **Convert to Shape**.
- **Obrazy** zostają osobne, w pełnej rozdzielczości. Kadrowany obraz zachowuje ukrytą część. Filtr lub mieszanie staje się częścią obrazu.
- **Tła, obramowania i linie** stają się kształtami. Okręgi, elipsy i kapsułki z Lolly Design zostają kształtami.

Układ jest przybliżony. Złożony filtr lub maska staje się obrazem. Wszystkie slajdy przyjmują rozmiar pierwszej strony.

Jak przenieść prezentację do Lolly, opisują [Zmień markę prezentacji](/info/rebrand.html) i [Zaimportuj projekt](/info/design-import.html).
:::

::: details Penpot
Większość narzędzi, które eksportują SVG, eksportuje też plik **Penpot** (`.penpot`). W Penpot wybierz projekt i **Import**. Jeśli połączysz Penpot z Lolly, **Wyślij do Penpot** zaimportuje plik za Ciebie.

- Tekst, kształty, ścieżki, gradienty i obrazy można nadal edytować.
- Kolor lub czcionka z Twojego systemu projektowego to połączony token. Gdy zmienisz token, zmieni się każdy kształt, który go używa.
- Cały projekt jest komponentem w panelu Assets.
- Złożona ilustracja lub żywe płótno staje się obrazem.

Każda ramka z Lolly Design staje się planszą. Trafiają tam też kolory, style typograficzne i tokeny systemu projektowego. Aby odzyskać zmieniony token, zaimportuj plik w [Lolly Design System Setup](/info/brand-studio.html).
:::

::: details Word, OpenDocument i InDesign
**Lolly Doc Studio** eksportuje do formatów **Word** (DOCX) i **OpenDocument** (ODT) akapity i nagłówki, które możesz edytować. Plik Word używa czcionek i koloru tekstu z systemu projektowego oraz wybranego rozmiaru strony.

**Lolly Design** eksportuje **InDesign IDML (static subset)**: tekst, prostokąty, owale i obrazy PNG lub JPEG, z jedną rozkładówką na każdą planszę. W InDesign sprawdź połączenia obrazów, czcionki i zawijanie tekstu. Efekty, animacja, tekst płynący między ramkami i nieobsługiwane kształty zatrzymują eksport, a raport je wymienia. Gotową grafikę wyślij jako PDF.
:::

::: details Osie czasu: dotLottie i Premiere
**dotLottie** tworzy z osi czasu Lolly Design animację, którą możesz edytować w narzędziach Lottie. Co zachowuje plik, wymieniają [Animacje Lottie](/info/sequence-editor.html#lottie-animations). **Premiere XML + media** pakuje klipy i ich oryginalne media dla Premiere. Zobacz [Wymiana Premiere XML](/info/sequence-editor.html#premiere-xml-exchange).
:::

::: details SCORM (pakiety szkoleniowe)
Włącz **Szkolenia i kursy** w sekcji **Ustawienia → Dodatkowe opcje**. Potem wybierz **Eksportuj kurs** w narzędziu albo dla folderu lub zaznaczenia w Projektach. W Lolly Design wybierz **SCORM (LMS)** i naciśnij **Pobierz**.

1. Sprawdź treść i kolejność.
2. Dla każdego źródła wybierz nieruchome strony, wideo, dźwięk lub plik do pobrania oraz dodaj tekst lekcji i opisy.
3. Obejrzyj podgląd kursu.
4. Wybierz Website, SCORM 1.2, SCORM 2004 4th Edition lub eksperymentalny cel xAPI i pobierz plik ZIP.

Osoba ucząca się musi potwierdzić każdą wymaganą lekcję i wybrać Finish. Pakiet nie wymaga konta Lolly. Umieść plik ZIP typu Website na hostingu albo zaimportuj plik ZIP dla LMS bez zmian i sprawdź kurs tam, zanim go udostępnisz. Cały przewodnik to [Zbuduj kurs](/info/training-creators.html).
:::

### DXF (pliki do cięcia)

Wycinarki laserowe, plotery do folii i maszyny CNC czytają DXF. Projekt ze Street Map składa się z samych obrysów, więc każda droga staje się ścieżką cięcia.

::: showcase
![Render Paryża w Street Map w kolorze tuszu na kremowym tle - czysta grafika liniowa, więc każdy obrys zostaje zachowany przy przekazaniu do wycinarki](/t/url-shot?url=%2F%23%2Ftool%2Fstreet-map%3Fcity%3Dparis%26roadColor%3D1a1a2e%26waterColor%3D93c5fd%26background%3Dfaf7f2%26full&width=1440&height=900&dpi=96&waitMs=3200&cropSelector=%23tool-canvas&walker=1&format=svg&dark=1&filename=vt-street-map-cut)

Paryż jako siedem ścieżek cięcia.
:::

::: details Co pomija plik DXF
Lolly Asset Export, Diagrams, Growth, Lolly Logo Wall, QR Code, Signage, Street Map i Wordmark eksportują DXF w formacie AutoCAD R12, z konturami w milimetrach. Tekst staje się konturami. Każdy kolor staje się najbliższym kolorem AutoCAD Color Index, który często ustala operację maszyny.

Zdjęcie lub obszar z filtrem nie ma ścieżki cięcia, więc eksport go pomija i ostrzega. Aby zachować obrazy, użyj SVG lub PDF. Tekst, którego nie obejmuje żadna czcionka, także [zastępcza](/info/fallback-fonts.html), zatrzymuje eksport z komunikatem, który cytuje ten tekst.
:::

<!--i:eti-film-->
## Ruch i dźwięk

### Wideo

Wybierz **MP4** lub **WebM**, a potem ustaw **Czas trwania**. **Rozpocznij po** czeka chwilę przed nagraniem, żeby czcionki i animacje zdążyły się ustalić.

![Ustawienia czasu dla eksportu animacji: Start after, Duration, Motion blur z Shutter angle i Record live](/t/url-shot?url=%2F%23%2Ftool%2Flottie-digi-ad%3Fformat%3Dmp4%26options&width=1440&height=900&dpi=192&waitMs=2500&cropSelector=.video-params&walker=1&format=svg&dark=1&filename=exp-video-settings)

Dla prezentacji otwórz menu Prezentuj w Lolly Design i wybierz **Eksportuj slajdy jako wideo**.

::: details Jakość, kodeki, napisy i muzyka
- **Jakość** ma poziomy: mniejszy plik, zrównoważona i najlepsza. **Zaawansowane** ma **Kodek**, **Liczba klatek na sekundę**, **Tryb szybkości** i **Koder**.
- **Rozmycie ruchu** (wyłączone, robocze, standardowe lub wysokie) rozmywa szybki ruch i wydłuża eksport. **Kąt migawki** ustala jego siłę.
- **Nagrywaj na żywo** nagrywa podgląd z ekranu w czasie rzeczywistym, jeśli przeglądarka to umożliwia.
- **Napisy** dodają **Osadzoną ścieżkę** albo **Pliki towarzyszące .vtt + .srt** obok wideo.
- **Ścieżka audio** dodaje muzykę, która zapętla się albo kończy razem z klipem, z wyciszaniem na początku i końcu oraz poziomem głośności. **Duck to** ścisza muzykę, gdy klip ma dźwięk.
- **Slajdy** trwają tyle, ile mają ustawione, a bez własnego czasu tyle, ile podaje **Czas trwania**. Przejście między slajdami odtwarza się jako przenikanie.

Gdy przeglądarka nie potrafi zrobić MP4 lub WebM, link z prośbą o jeden z nich daje drugi. Gdy długie nagranie straci klatki lub długość, panel eksportu pokaże różnicę. W linku użyj `vq`, `codec`, `fps`, `seconds` i `wait` ([Parametry URL](/info/url-parameters.html#motion-and-timed-documents)).
:::

::: details Animacja odtwarzana w przeglądarce
**HTML** z dokumentu Lolly Design z osią czasu lub ze Snippet to jeden plik z przyciskami odtwarzania, przewijania i dźwięku. Czcionki, obrazy i dźwięk są w środku, a plik działa offline. Film ze scenami ma też menu. Sekwencji z klipem wideo, Lottie lub 3D nie można jeszcze wyeksportować do HTML, więc wyeksportuj wideo.
:::

::: details Nieruchome obrazy z kompozycji na osi czasu
Nieruchomy obraz z osi czasu [Sekwencji](/info/sequence-editor.html) to klatka w miejscu głowicy odtwarzania. Przesuń głowicę na wybrany moment i wyeksportuj.

Jeśli chcesz kilka obrazów, ustaw obok rozmiaru **Klatki**, do 64. Lolly dzieli sekwencję na równe części i bierze środek każdej z nich.

::: figure exporting-contact-sheet
Cztery klatki z jednej sekwencji.
:::

PNG, JPG, WebP i SVG są w pliku ZIP: `<name>-01.png`, `-02.png` i tak dalej. PDF ma jedną stronę na każdy obraz. W linku użyj [`cuts=`](/info/url-export.html#contact-sheets).
:::

::: details Napisy telewizyjne
Narzędzie Captions eksportuje też **TTML** i **SCC**, z tymi samymi słowami i czasami co pliki SRT i VTT.

- **TTML** to IMSC1.1 Text Profile z jednym obszarem na dole pośrodku. Nie ma koloru, czcionki ani pozycji dla poszczególnych napisów.
- **SCC** ma napisy CEA-608 typu pop-on na kanale 1, przy 29,97 klatki na sekundę z kodem czasowym drop-frame. Każdy napis zawija się po 32 kolumnach i ma najwyżej 15 wierszy. Znak spoza zestawów CEA-608 zatrzymuje eksport, a komunikat go pokazuje. Napis, który nie zdąży się załadować, zaczyna się kilka klatek później.

Lolly nie zapisuje napisów typu roll-up ani paint-on. SCC nie sprawdzono w narzędziu nadawczym ani w dekoderze sprzętowym, więc najpierw przetestuj plik we własnym systemie.
:::

### Animowane obrazy

**GIF** działa wszędzie i nadaje się do czatu i e-maila, ale ma mało kolorów. **APNG** i **Animowany WebP** mają pełny kolor i przezroczystość. Żaden z nich nie ma dźwięku.

### Dźwięk

Lolly Audiogram nagrywa Twój głos albo bierze dodany klip i zapisuje **MP3**, **WAV**, **M4A** lub **Opus**. Przycięcie nieskompresowanego pliku WAV bez zmiany głośności i bez wyciszania zachowuje oryginalne próbki.

<!--i:eti-copy-->
## Wiele plików naraz

| Masz | Użyj |
|---|---|
| Tabelę z wierszem na każdy plik | [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) tworzy plik ZIP z gotowymi plikami |
| Zapisane prace w Projektach | **Renderuj wybór** lub **Renderuj folder** |
| Jedną zmianę w kilku projektach | [Lolly Multi-edit](/info/batch.html#edit-several-saved-designs-together) otwiera je obok siebie |

::: details Narzędzia z wieloma stronami
Booklet, Print Sheet, Lolly Doc Studio i Lolly Markdown Slides eksportują PNG, JPG, WebP i SVG jako jeden plik na stronę, w pliku ZIP. Print Sheet zachowuje cały arkusz i znaczniki cięcia przy ustawionym DPI. Battlecards, z otwartego folderu `community`, zamienia każdy wiersz tabeli w stronę jednego pliku PDF.
:::

<!--i:eti-palette-->
## Kolor i HDR

Pliki na ekran używają sRGB, a pliki do druku CMYK. Karta **HDR** rozjaśnia kolory marki i biały tekst na ekranie HDR, a ciemne obszary zostają ciemne. Domyślnie jest wyłączona.

::: details HDR (jasne kolory)
Karta pojawia się dla PNG, JPG, AVIF, TIFF, MP4 i WebM. Ma cztery suwaki: **Biały** (najjaśniejszy punkt, od 400 do 2000 nitów), **Reach** (jak głęboko w tony sięga blask), **Dark lift** (`0` zostawia ciemne tony ciemne) i **Ostrość** (nasycenie kolorów).

Blask widać w Podglądzie, Szybkim podglądzie i Safari na urządzeniach Apple albo w Chrome na monitorze HDR. Na ekranie SDR plik wygląda zwyczajnie.

::: warning Wiele platform usuwa HDR
Platforma, która zapisuje nową kopię przesłanego pliku, może zostawić obraz ciemny lub wyblakły. Używaj HDR tam, gdzie masz kontrolę nad ekranem lub stroną.
:::

W linku użyj `hdr=1` albo `hdr=1600-60-0-50` dla Biały, Reach, Dark lift i Ostrość. W [wierszu poleceń](/info/cli.html) `--hdr=1` działa dla PNG i JPG. Aby zachować oryginały HDR podczas edycji, zobacz [Edycja w szerokim gamucie i HDR](/info/hdr-editing.html). Co zawiera każdy plik, wymienia [Więcej o hdr](/info/url-parameters.html#more-on-hdr).
:::

::: details Profile kolorów
- **PNG i JPG:** sRGB z osadzonym profilem.
- **TIFF:** nieskompresowany sRGB.
- **Print PDF:** CMYK, ze standardem druku w intencji wyjściowej.
- **Print TIFF:** piksele CMYK, ze standardem druku w metadanych i bez osadzonego profilu.
- **SVG:** sRGB.
- **EMF i EPS:** RGB urządzenia. **EPS (CMYK)** to CMYK urządzenia.
- **DXF:** AutoCAD Color Index.

Oba formaty TIFF wymagają komputera, bo przeglądarka w telefonie ich nie wyświetla.

SVG, EPS i DXF zamieniają tekst w kontury. EMF zachowuje tekst, który można edytować w Office i Prezentacjach Google, chyba że zaznaczysz **Konturuj czcionki**. W wektorowym PDF tekst zamieniony na kontury nadal można wyszukać i skopiować. W linku wybierzesz to przez [`_text`](/info/url-parameters.html#the-file). Jak Lolly pracuje z kolorem, wyjaśnia [Kolor w silniku](/info/colour-engine.html).
:::

::: details PDF/X-4 i własny profil drukarski
Aby Print PDF był zgodny z PDF/X-4, wczytaj własny profil CMYK i wybierz jego wiersz **Embed** na karcie **Profil**. Wbudowany profil FOGRA39 przelicza kolory, ale nie jest osadzany, bo ma nowszą wersję, niż dopuszcza PDF/X-4. Deklarację PDF/X-4 uniemożliwiają też grafika RGB, której nie dało się przeliczyć, **Szczegóły odcisku** i hasło **Mocne**. Szczegóły ma temat [Kiedy Print PDF deklaruje PDF/X-4](/info/url-export.html#when-a-print-pdf-claims-pdf-x-4).
:::

<!--i:eti-badge-check-->
## Co jest zapisane w pliku

Lolly dodaje zapisy o tym, jak powstał plik. Otwórz **Deklaracje treści** w panelu eksportu, aby je zobaczyć i odznaczyć te, których nie chcesz.

::: figure exporting-what-travels
Każdy zapis, jego wartość domyślna i parametr w linku.
:::

::: details Wybierz licencję dla swojej pracy
**Licencja** zaczyna od *Brak (wszelkie prawa zastrzeżone)*. Możesz wybrać CC0 1.0, Public Domain Mark 1.0 lub licencję Creative Commons 4.0 (BY, BY-SA, BY-NC, BY-NC-SA, BY-ND lub BY-NC-ND). Nazwa licencji i link do niej trafiają do metadanych pliku i jego Content Credential. Lolly nie sprawdza ani nie egzekwuje warunków. Wybór zapisuje się razem z dokumentem. W linku użyj `licence=`. Narzędzie Claim ma własne pole licencji.
:::

::: details Pochodzenie i znak wodny
**Metadane.** Jeśli format ma takie pola, w pliku jest nazwa programu, źródło, nazwa narzędzia i Twój podpis autora. Nic nie jest wysyłane.

**DRAFT stamp.** Narzędzie eksperymentalne nakłada widoczny stempel. Odznacz **Include DRAFT stamp**, aby go pominąć.

**Lolly Imprint.** Ten niewidoczny znak wodny jest domyślnie włączony w PNG, JPG, JPEG XL, WebP, AVIF, TIFF i BMP oraz w obrazach, które Lolly rysuje w pliku PDF lub PowerPoint. Nigdy nie jest dodawany do Twojego obrazu. Przetrwa ponowną kompresję, więc [Lolly Verify](/#/verify) nadal rozpozna kopię. To wskazówka, która nie dowodzi, skąd pochodzi obraz. Nie zawiera danych osobowych. Odznacz **Lolly Imprint** albo użyj `imprint=0`. Nie zmierzono, czy przetrwa ponowne zakodowanie do AVIF. [Jak działa Imprint](/info/what-verify-checks.html#the-lolly-imprint)

**Trwałe poświadczenie.** Ten drugi znak wodny używa formatu TrustMark, który potrafią odczytać inne narzędzia. Domyślnie jest wyłączony, bo jednorazowo pobiera model i spowalnia każdy eksport. Działa dla PNG, JPG, WebP, AVIF i TIFF w aplikacji webowej. W linku użyj `durable=1`.
:::

::: details Zapis systemu projektowego
Plik zapisuje system projektowy, jego opublikowaną wersję i [wariant kolorystyczny](/info/colourways.html), na przykład *Records: Acme · Colourway: Beach*. Karta **System projektowy** w **Deklaracjach treści** pokazuje dokładne słowa przed eksportem, a Lolly Design podaje je w sekcji *Osadzone w eksportach*. Odznacz kartę, aby pominąć zapis. Nazwa systemu projektowego może być nazwą klienta, więc najpierw przeczytaj te słowa.

Opis też podaje wariant kolorystyczny: *"Made with https://lolly.tools : Chart (Beach colourway)"*. Wybór jasnej lub ciemnej wersji nie jest zapisywany.

[Lolly Verify](/#/verify) pokazuje ten zapis jako **System projektowy**. *Recreate with these settings* otwiera narzędzie ponownie z tą samą wersją i wariantem kolorystycznym. Jeśli tego systemu projektowego nie ma na urządzeniu, narzędzie otwiera się z aktywnym.

Zapis pomijają: Lolly Batch, folder wyeksportowany z Projektów i kolekcja 3D, a w aplikacji terminalowej wsad CSV, eksport z Projektów i widok renderowania wszystkiego. Aby zapisać system projektowy, wyeksportuj pojedynczy plik z narzędzia.

W linku użyj `_madewith=0`, aby pominąć zapis. W wierszu poleceń użyj `--no-madewith`. Dla serwera MCP użyj `madeWith: false`.
:::

::: details Umiejętności marki, strony marki i firmy partnerskie w zapisie
**Umiejętności marki.** Gdy agent poda [umiejętności marki](/info/brand-skills.html), do których się stosuje, zapis ma każdą z nich z numerem rewizji, na przykład *Guided by: acme-brand 1.0*. Lolly nie sprawdza, czy praca jest zgodna z umiejętnością. Lista pochodzi tylko z argumentu `brandSkills` [serwera MCP](/info/mcp.html), więc praca zrobiona w aplikacji jej nie ma. Tekst umiejętności wewnętrznej nigdy nie jest zapisywany. PDF lub JPEG z serwera MCP ma tę listę tylko w swoim Content Credential, więc dla tych plików przekaż `c2pa`.

**Strona marki.** Wydawca systemu projektowego może dodać do zapisu adres swojej [strony marki](/info/brand-page.html#lead-back-from-your-files). Ustawienie jest domyślnie wyłączone, a skopiowany lub zaimportowany system projektowy przychodzi z wyłączonym. Zarządzany system projektowy zachowuje adres ustawiony przez osobę, która nim zarządza.

**Firma partnerska.** Praca z programu partnerskiego Lolly Work zapisuje firmę, program i rewizję danych firmy, na przykład *Partner: Northwind IT (Resellers, EMEA)*, oraz rewizję zestawu dla partnera. Nie zapisuje osoby, danych kontaktowych, adresu ani waluty. Zobacz [Zapis partnera w plikach](/info/manage/partner-programmes.html#the-partner-record-in-files).

Odznacz kartę **System projektowy**, aby pominąć to wszystko.
:::

::: details Gdzie każdy format trzyma zapis systemu projektowego
- **Content Credential:** `designSystem`, `designSystemLabel`, `designVersion`, `themes`, `brandSkills` i `brandPage` w asercji `tools.lolly.export`.
- **PNG, JPEG, WebP i JXL:** te same wartości jako właściwości `lolly:` w pakiecie XMP, w przestrzeni nazw `https://lolly.tools/ns/export/1.0/`.
- **SVG:** te same właściwości `lolly:` w bloku `<metadata>`.
- **PDF:** słowa kluczowe, na przykład *Design system: Acme* i *Colourway: Beach*.

HTML, Markdown i CSS trzymają zapis tylko w swoim Content Credential. CSV, JSON, pliki kalendarza, EPS, EMF, DXF i BMP nie mogą go przechować, więc karta się nie pojawia. PNG narysowany przez wiersz poleceń bez przeglądarki ma zapis tylko w swoim poświadczeniu.
:::

::: details Content Credentials (C2PA)
Content Credential to podpisany zapis [C2PA](https://c2pa.org) o tym, co i kiedy utworzyło plik. Późniejsza zmiana pliku widoczna jest jako naruszony zapis. Karta **C2PA** jest zaznaczona w prawie każdym narzędziu. Odznacz ją albo użyj w linku `c2pa=off`, aby pominąć poświadczenie. SVG traci wtedy także poświadczenia grafik, które zawiera. Lolly podpisuje na Twoim urządzeniu, a klucz nigdy go nie opuszcza.

**Formaty.** PDF, PNG, APNG, JPG, GIF, SVG, SVGZ, TIFF, WebP, AVIF, MP4, WebM, HTML, Markdown, CSS, MP3, WAV, M4A, OGG, Opus i FLAC, także wewnątrz pliku ZIP. ICO, EPS, EMF, DXF, BMP, PowerPoint, formaty Office oraz pozostałe formaty tekstowe i danych nie mogą go mieć. Poświadczenie w plikach WebM, OGG i Opus odczyta tylko Lolly Verify. Inne czytniki wymagają najpierw rozpakowania SVGZ.

**Co zapisuje poświadczenie**

- Narzędzie, aplikację i czas oraz to, który renderer narysował stronę Lolly Design.
- [System projektowy i wariant kolorystyczny](#the-design-system-record).
- Twoje ustawienia. Wybory z menu, liczby, przełączniki i kolory są zapisywane bez zmian. Tytuły, nazwiska, notatki, linki i daty, które wpisujesz, zapisują się tylko jako odciski cyfrowe, więc nikt nie przeczyta tych słów w pliku.
- Twoje imię, nazwisko i e-mail jako autora, tylko gdy włączone jest **Użyj moich danych, aby utworzyć** w sekcji **Ustawienia → Preferencje → Twoje dane**.
- Obrazy na stronie, które mają własne poświadczenie, i zapisane w nich źródło AI. W Darkroom, Filtrze i Lolly Asset Export obraz jest zapisywany jako oryginał.
- [Utwory z podanym autorstwem](#source-credits), na przykład emoji, i [zapisane melodie](/info/generated-music.html#what-a-track-records) w eksporcie wideo lub audio. Autor melodii jest zapisywany tylko przy włączonym **Użyj moich danych, aby utworzyć**.
- Dla klipu wyciętego z [nagrania](/info/batch.html#start-from-a-recording): nazwę pliku i odcisk cyfrowy nagrania oraz początek i koniec cięcia. Słowa, osoby mówiące i folder są pomijane.
- [Zatwierdzenie](/info/work-approvals.html#review-an-exported-file) z Lolly Work, jeśli je zapisano: identyfikator, datę i odcisk cyfrowy sprawdzonego pliku. Nie ma tam nazwisk, adresów e-mail ani komentarzy.
- Dla pliku utworzonego z [intencji](/info/visual-intent.html#what-goes-in-the-file): cel, narzędzie i język. Prompt jest odciskiem cyfrowym, chyba że osoba lub agent uruchamiający renderowanie poprosi o zapisanie słów.

**Co widzą inni.** Poświadczenie odczytają aplikacje Adobe, `c2patool` i contentcredentials.org/verify. Pokażą podpisującego jako *unverified*, bo klucz powstał na Twoim urządzeniu. Aby podpisywać [zweryfikowaną tożsamością](/info/content-credentials-identity.html), zarejestruj się w sekcji **Ustawienia → Preferencje → Content Credentials**.

Aby sprawdzić plik, upuść go na [Lolly Verify](/#/verify) albo uruchom `lolly validate <file>`. PDF z hasłem nie może mieć poświadczenia. Narzędzia pomocnicze, które zmieniają Twój własny plik, nie dodają poświadczenia.
:::

::: details Autorstwo źródeł
Gdy projekt używa czyjegoś utworu, na przykład zestawu emoji, poświadczenie zapisuje utwór, jego autora, licencję i to, co zmieniono. Wiersz **Przypisania źródeł** w **Deklaracjach treści** pokazuje przed pobraniem, czego wymaga każde źródło. Po pobraniu Lolly odczytuje plik, aby potwierdzić przypisania. Gdy licencja daje wybór, karta pokazuje możliwości. Lolly nigdy nie blokuje pobierania. W narzędziu rysowanym jako jeden SVG emoji pochodzą z Twojego urządzenia i nie mają przypisania. Licencje wymieniają [Prawa do utworów i autorstwo](/info/creative-rights.html).
:::

<!--i:eti-lock-->
## Ochrona hasłem

Dla PDF lub ZIP otwórz **Hasło** w **Deklaracjach treści** i wpisz hasło. Dla poufnego pliku wybierz **Strong: Encrypted AES-256**. **Weak: Simple Password** powstrzymuje tylko przypadkowe otwarcie.

::: details Co obejmuje każda blokada
- **Słaba dla PDF:** 40-bitowe RC4, dla PDF w RGB bez znaczników drukarskich i spadu. Hasło musi być w zwykłym ASCII i liczą się tylko pierwsze 32 znaki.
- **Mocna dla PDF:** AES-256 (PDF 2.0), dla każdego PDF, także Print PDF i plików PDF we wsadowym ZIP. Print PDF zachowuje CMYK, znaczniki i intencję wyjściową, ale nie może deklarować PDF/X-4.
- **ZIP:** eksport ZIP, folder z Projektów lub wsad. Hasło blokuje każdy plik w środku, przez ZipCrypto (słabo) lub AES-256 (mocno). PDF w środku też jest zablokowany przez AES-256.

Puste hasło oznacza brak blokady. Lolly nigdy nie zapisuje wpisanego hasła w linku. Link z `?password=` działa raz, a Lolly usuwa hasło z adresu ([więcej o password](/info/url-parameters.html#more-on-password)).

Jak zabezpieczyć hasłem link do udostępniania, opisuje [Udostępnij link](/info/using.html#the-link).
:::

<!--i:eti-link-->
## Kopiuj, udostępnij lub wyślij

- <!--i:photos--> **Kopiuj** umieszcza plik w schowku. Jeśli przeglądarka nie potrafi kopiować obrazów, Lolly pobiera plik.
- <!--i:folder--> **Keep editable** zapisuje projekt w Projektach, żeby można było później go zmienić.
- <!--i:link--> **Udostępnij** tworzy [link lub plik .lolly](/info/using.html#sharing-your-work).
- <!--i:upload--> **Wyślij do** umieszcza plik w połączonej usłudze, na przykład na Dysku Google.
- <!--i:layers--> **More ways to save and reuse** ma **Save to Projects folder…**, **Save output to Assets** i **Make many versions**.

::: details Linki do udostępniania z Dysku Google, Nextcloud, S3, Dropbox i OneDrive
Gdy wyślesz plik, **Utwórz link do udostępniania** tworzy link w tej usłudze bez ponownego przesyłania. **Udostępnij przez swoją chmurę** w oknie udostępniania wysyła plik `.lolly` i od razu tworzy do niego link. Panel pokazuje, kto może otworzyć link i kiedy on wygaśnie.

Aby przestać udostępniać, otwórz **Udostępnione przez Ciebie linki** w oknie udostępniania. Link z Nextcloud może mieć hasło i datę ważności. Link z S3 działa od 1 do 7 dni i nie można go wyłączyć wcześniej. Lolly nie trzyma na serwerze kopii pliku ani Twojego logowania. Co otrzymuje każda usługa, wymienia [Prywatność](/info/privacy.html#every-network-request-the-app-can-make).
:::

::: details Zatwierdzanie i dostarczanie z Lolly Work (opcjonalnie)
[Organizacja, która korzysta z Lolly Work](/info/organisation.html), może wybrać formaty i ustawienia widoczne dla jej członków. Gdy plik wymaga zatwierdzenia, zamiast **Pobierz** jest **Poproś o zatwierdzenie**.

Lolly Work może też dostarczyć plik do miejsc docelowych S3, WebDAV i HTTP, z etapami zatwierdzania, potwierdzeniami i zapisem audytu. Taka dostawa wysyła plik do usługi organizacji. Zwykłe pobieranie zostaje na Twoim urządzeniu. Operatorzy mogą przeczytać [przewodnik po dostarczaniu](/info/work-delivery.html) i [Wsad i automatyzacja CLI](/info/cli-automation.html#organisation-jobs-with-lolly-work).
:::

::: details Identyfikatory formatów w linkach i CLI
W linku użyj `format=png`. W [wierszu poleceń](/info/cli.html) użyj `--export=png`. Wszystkie wartości wymieniają [Linki, które coś robią po otwarciu](/info/url-export.html#every-format-value). Wiersz poleceń przyjmuje też `svgz`, `wmf`, `bmp`, `aac`, `ogg` i `flac`, a formaty pakietów `rpm` i `tar.gz` umieszczają plik w pakiecie dla Linuksa.
:::
