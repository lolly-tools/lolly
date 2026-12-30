# Zaimportuj projekt

Otwórz w Lolly Design plik z Figmy, Penpota, Illustratora, InDesigna, Photoshopa lub Affinity i edytuj jego tekst, kształty i obrazy. Plik jest odczytywany na Twoim urządzeniu i nic nie jest wysyłane.

::: steps
- <!--i:eti-lolly--> **Otwórz import** W [Lolly Design](/#/tool/design) otwórz **menu Lolly** i wybierz **Zaimportuj projekt**.
- <!--i:eti-layers--> **Wybierz sposób** W sekcji **Importuj jako** zastąp planszę, dodaj plansze albo zrób wideo.
- <!--i:eti-upload--> **Wskaż plik** Każda warstwa staje się polem, które możesz edytować.
- <!--i:eti-eye--> **Porównaj** Sprawdź czcionki i kolory z oryginałem.
:::

![Lolly Design z plakatem na płótnie i menu Lolly u góry paska narzędzi](/t/url-shot?url=%2F%23%2Ftool%2Fdesign%3Fz%3D1zZXLcoMgFIafhuya0UO8ZJFFE8fpPg_QIYrKlIgD5GKfvoPX4CSdNnXRlZzzy-Hn84AHcaVqg7wtCrYIgKUIAOFXBFCZEewQwAcrx3QmyZEO0rXNO21UW9GljVwn7BJFl8BelzjkQ1kE2MHYx9iMg8joU0NE6vuW2JHko6XB4GQXndW17RUC2-3asc0O8bBIU7bQulLNMEYQc8F5vdRCcIUgNk8Ecca4pnKpzjnCcTsbR82bCDyIq0JooZqh0kLWLwfJ0py-aHlSCoFf6PdcsnTPPs08F9pUIriQe3GSickqwQ0fI2T5zkgIR6Yk9pwE--tOYhrhKBFnKh_DLW-_qkVX06v-KdzAhruy2Qa-zRb6uF-iKRoLeRzXE-WopExVnNSDeKEsL0bZN5_qZl6Drl2oN8JZSd9uZrltmnCWl0MdTrNxw2db02Lcc2Z1L0moS9JBrEjaH4b7wGtK5N-Bh9gmHk7O3vToufeIQzAz73D1C9yy13_HO0tpsqY_550wXc_e4C5gG7g3uT7udvhWMnUgJX2KuveQ-ir8d02eEj3DreK5c1B3g6UTLJ_s9ZmoP9nr32L3osVlY36yi2Jjfq1f&width=1000&height=680&dpi=192&waitMs=6000&format=svg&walker=1&chrome=1&localize=1&dark=1&filename=design)

<!--i:eti-layers-->
## Wybierz, jak plik się otworzy

| Importuj jako | Co dostaniesz |
|---|---|
| **Zastąp tablicę** | Jedną stronę w rozmiarze pliku. Przy długim pliku PDF lub prezentacji Lolly zapyta, którą. |
| **Jako obszary robocze** | Każdą stronę lub slajd jako planszę |
| **Jako sceny z czasem** | Każdą stronę jako scenę na osi czasu |

<!--i:eti-image-upload-->
## Co przechodzi z każdej aplikacji

| Aplikacja | Plik | Co przechodzi |
|---|---|---|
| **Figma** | `.fig`, z *File → Save local copy* | Edytowalne warstwy, bez konta Figma i bez wtyczki |
| **Penpot** | `.penpot` lub `.zip` | Plansze, warstwy, strony i grupy. Plik `.penpot` zachowuje też [układy](#penpot-layouts-kept-or-fixed). |
| **Illustrator** | `.ai` zapisany jako *PDF-compatible* lub `.pdf` | Grafika wektorowa, tekst i obrazy |
| **InDesign** | `.idml` albo `.indd` i `.indt` w [wersji próbnej](#indesign-files) | Każda rozkładówka z marginesami |
| **Photoshop** | `.psd` lub `.psb` | Tekst, kształty i ścieżki. [Pozostałe warstwy](#photoshop-files) stają się obrazami. |
| **Affinity** | `.af`, `.afdesign`, `.afphoto`, `.afpub` lub `.aftemplate` | [Plansze, kształty, tekst i obrazy](#affinity-files) |
| **PowerPoint** | `.pptx` | Jeden slajd lub wszystkie. [Zmień markę prezentacji](/info/rebrand.html) zmienia też wygląd. |
| **AutoCAD i aplikacje CAD** | `.dxf` | [Linie, krzywe i tekst](#dxf-drawings-and-floor-plans), w grupach |
| **Każda inna aplikacja do projektowania** | `.svg` | Kształty, tekst i obrazy. W Figmie przed eksportem odznacz *Outline text*. |

::: details Pliki Premiere, Final Cut i Bannerbear
- **Premiere** i Final Cut Pro 7: plik `.xml` albo ZIP z XML i mediami z Lolly. [Wymiana XML z Premiere](/info/sequence-editor.html#premiere-xml-exchange)
- **EDL, OpenTimelineIO i Final Cut Pro X**: plik `.edl`, `.otio` lub `.fcpxml` (od 1.8 do 1.11). [Wymiana EDL, OpenTimelineIO i FCPXML](/info/sequence-editor.html#edl-opentimelineio-and-fcpxml-exchange)
- **Bannerbear**: szablon obrazu V5 jako `.json`. [Szablony Bannerbear](#bannerbear-templates)

Przy plikach z osią czasu wybierz **Zastąp tablicę**. Klipy otworzą się na osi czasu, a raport z importu wymieni, czego nie zastosowano. Wszystkie inne pliki, które otwiera Lolly, wymieniają [Formaty](/info/formats.html#bringing-files-in).
:::

Nie masz pliku pod ręką? Otwórz jeden z tych projektów.

::: try ticket city-prague beach-poster
:::

<!--i:eti-box-->
## Co się dzieje z warstwami

- **Tekst** pozostaje tekstem, z rozmiarem, grubością, wyrównaniem i kolorami.
- **Prostokąty, okręgi i pigułki** pozostają kształtami, z wypełnieniem, kryciem i obrotem.
- **Obrazy** trafiają do **Moje obrazy** na Twoim urządzeniu.
- **Złożona grafika** z gradientami lub mieszaniem staje się obrazem, który zachowuje wygląd.

Zanim udostępnisz wynik, porównaj go z oryginałem. Przycięty tekst, brakujące czcionki i kolory CMYK mogą wyglądać inaczej.

<!--i:eti-palette-->
## Czcionki i kolory w Twoim systemie projektowym

Czcionka, której nie masz, zmienia się na czcionkę z Twojego systemu projektowego. Powiadomienie wymienia każdą zmianę i ma przycisk **Dodaj czcionki marki**. Jeśli chcesz zachować czcionkę swojej firmy, przed importem dodaj ją w sekcji czcionek **Typ** w [Lolly Design System Setup](/info/brand-studio.html). Zaimportowane kolory zostają, dopóki nie wybierzesz innych ze swojej palety.

<!--i:eti-info-->
## Uwagi do poszczególnych aplikacji

::: details Układy z Penpota: zachowane lub stałe
Plik `.penpot` zachowuje układy flex i grid, zagnieżdżone grupy, nazwane strony, krycie i tryby mieszania. Kontrolki wyjaśnia [Układ w Lolly Design](/info/design-layout.html). Grupa z maską, cieniem lub rozmyciem staje się obrazem, jeśli da się zachować jej wygląd, a nieobsługiwane połączenie pokazuje błąd.

Starszy eksport ZIP z Penpota ma każdą stronę jako SVG, więc każda warstwa ma stałą pozycję. Komunikat po imporcie podaje, ile układów stało się stałymi. Pojedyncza plansza wyeksportowana jako SVG importuje się tak samo, bez komunikatu.
:::

::: details Pliki InDesign
**Import `.indd` i `.indt` to wersja próbna.** Odstępy, style i efekty mogą się różnić od InDesigna, a raport z importu wymienia ostrzeżenia. Gdy wynik jest ważny, wyeksportuj z InDesigna plik `.idml` (*File → Export → InDesign Markup*) i zaimportuj właśnie jego.

Lolly konwertuje plik na Twoim urządzeniu, bez InDesigna. Otwierają się pliki z InDesigna 2.0 i nowszego, do 100 MB w aplikacji i 128 MB w terminalu. Konwersję możesz anulować.

- **Zachowane:** style akapitów i znaków, elementy stron wzorcowych, tabele, listy, wypełnienia, obrysy, zaokrąglone rogi, krycie i tryby mieszania.
- **Przybliżone:** tekst wyjustowany jest wyrównany do lewej. Ramka z kilkoma rozmiarami lub czcionkami używa najczęstszych. Gradient używa swojego pierwszego koloru. Tekst płynący przez kilka ramek trafia w całości do pierwszej. Scalone komórki tracą wewnętrzne obramowania, a kształty rogów inne niż zaokrąglone są rysowane jako zaokrąglone.
- **Pominięte:** odstępy przed akapitami i po nich, wcięcia, wersaliki, kapitaliki, indeks górny i dolny, skala pozioma, pochylenie, oblewanie tekstem, cienie, inne efekty, wyrównanie w pionie w ramce, style tabel i obiekty zakotwiczone w tekście. Raport liczy każde z nich.
- **Brakujące zdjęcie:** zaznacz jego nazwę w Nawigatorze, wybierz **Ustaw obraz** w Inspektorze i prześlij oryginał.

W terminalu `lolly adobe indd document.indd --output=document.idml` konwertuje plik, a `lolly adobe idml document.indd` wymienia każdą rozkładówkę. Konwerter powstał na podstawie przykładowych plików. [Źródło i zastrzeżenia](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/indd/vendor/indd-utils)
:::

::: details Pliki Photoshop
Lolly otwiera 8-, 16- i 32-bitowe dokumenty RGB, w skali szarości, CMYK i Lab, a pokazuje je w 8 bitach. Tekst, efekty i obiekty inteligentne, których Lolly nie potrafi odczytać, stają się obrazami lub przybliżeniami. Zgodność z Photoshopem nie jest sprawdzona, więc porównaj wynik.

W terminalu możesz obejrzeć plik, zachować nietkniętą kopię albo utworzyć dokument Lolly Design:

```sh
lolly adobe psd-inspect original.psd
lolly adobe psd-preserve original.psd --output=preserved.psd
lolly import template.psd --output=design.json --media=media
```

Ostatnie polecenie zapisuje każdą warstwę obrazu jako PNG w `media`, więc `lolly package design.json --asset-dir=media` może zrobić z tego plik `.lolly`. Warstwy z Photoshopa i GIMP-a otwiera też do korekcji kolorów [Lolly Darkroom](/info/darkroom.html).
:::

::: details Pliki Affinity
Pliki z Affinity 1, 2 i 3 otwierają się na Twoim urządzeniu, bez Affinity.

- **Zachowane:** plansze (lub strony), grupy i ich nazwy, krycie, popularne tryby mieszania, prostokąty, krzywe z edytowalnymi punktami, wypełnienia płaskie i gradientowe, obrysy, cienie, style tekstu, tabele i obrazy.
- **Pominięte lub przybliżone:** fazowanie, rozmycie, poświata i inne efekty, dopasowania, filtry na żywo, maski, strony wzorcowe, obrysy po wewnętrznej lub zewnętrznej stronie krzywej i profil kolorów obrazów CMYK. Raport z importu wymienia każde z nich z liczbą.
- **Tekst** jest układany od nowa, więc podziały wierszy mogą się przesunąć. Brakująca czcionka zmienia się na najbliższą.

Affinity nie publikuje swojego formatu plików. Moduł odczytu powstał z pomocą AI na podstawie publicznego opisu i nie był sprawdzany w Affinity. Jeśli warstw nie da się odczytać, plik otwiera się jako jeden obraz z informacją. Gdy wynik jest ważny, wyeksportuj z Affinity plik SVG lub PDF.

Plik może mieć do 96 MB i 32 miliony zdekodowanych pikseli. Biblioteki zasobów, pędzle i style się nie otwierają. W terminalu `lolly affinity file.afdesign` wypisuje szczegóły, `--preview=preview.png` zapisuje podgląd, a `--output=design.json` warstwy. [Źródło i pochodzenie](https://github.com/lolly-tools/lolly/tree/main/packages/node-shell/wasm/affinity/vendor/vectorcraft-affinity)
:::

::: details Rysunki DXF i rzuty
Otwierają się pliki ASCII i binarne zapisane w AutoCAD-zie od R12 do 2018. Każda warstwa DXF staje się grupą, a każdy tekst polem tekstowym. Rysunek jest skalowany do około 2400 pikseli na dłuższym boku. Raport z importu podaje rzeczywistą skalę jako „one pixel is N mm”. Plik bez jednostek jest odczytywany w milimetrach.

- **Pominięte i policzone w raporcie:** odnośniki zewnętrzne (XREF), arkusze obszaru papieru, rzutnie, warstwy wyłączone lub zamrożone, kreskowania, bryły, linie odniesienia i obrazy. Odnośnik zewnętrzny otwórz jako osobny plik.
- **Czcionki:** Lolly nie potrafi rysować czcionek SHX, więc taki tekst używa czcionki domyślnej.
- **Limity:** 32 MB, 2 miliony kodów grup, 250 000 elementów, 10 000 bloków i 2000 warstw Lolly Design. Bloki rozwijają się do ośmiu poziomów.

W terminalu `lolly dxf plan.dxf` wypisuje raport. `--output=plan.svg` zapisuje podgląd, `--output=plan.json` zapisuje pola, a `--layers=WALLS,DOORS` zostawia tylko te warstwy.
:::

::: details Szablony Bannerbear
Pobierz JSON szablonu V5 albo zostaw to [`lw render-api inventory`](/info/work-move-from-render-api.html), które zachowa kopię każdego szablonu. Otwórz plik tutaj albo uruchom `lolly import template.json`.

- **Zachowane:** tekst, prostokąty, okręgi i ramki obrazów, z pozycją, rozmiarem, obrotem i kryciem. Nazwy warstw stają się identyfikatorami, więc stare żądania mogą używać tych samych nazw.
- **Przybliżone:** kształt SVG staje się zwykłym polem, gotowym na grafikę.
- **Wymienione i pominięte:** obrazy i czcionki są wymienione, ale nie są pobierane. Pominięte są kody QR, kody kreskowe, oceny, Lottie, fale dźwiękowe, animowane tła, grupy, ukryte warstwy i warstwy bez stałego pola.

Ten import powstał na podstawie publicznej dokumentacji Bannerbear i nie działał jeszcze na prawdziwym koncie. Porównaj wynik z podglądem szablonu. Bannerbear V2 i Placid podają tylko nazwy pól i podgląd, więc te szablony odtwórz na oko.
:::

<!--i:eti-film-->
## Zrób z tego wideo

Wybierz **Jako sceny z czasem** albo upuść plik na galerię i wybierz **Utwórz wideo z jego klatek**. Każda ramka, plansza lub strona staje się klipem, po kolei. Przytnij klipy, dodaj muzykę lub głos lektora, a potem wyeksportuj MP4, WebM, GIF lub APNG. [Edytor sekwencji](/info/sequence-editor.html)

<!--i:eti-sparkles-->
## Co dalej

- [Udostępnij projekt z regułami](/info/create-a-tool.html): pozwól innym zmieniać słowa i obrazy.
- [Choreograph](/info/animating.html#choreograph-one-click-a-whole-motion-arc): ożyw warstwy zaimportowanej strony.
- [Zrób wiele wersji](/info/batch.html#make-many-versions-of-one-design): jeden gotowy plik dla każdego wiersza arkusza.
- [Eksport pliku](/info/exporting.html#word-opendocument-and-indesign): druk, internet i InDesign IDML.
- [Tokeny projektowe](/info/design-tokens.html): przenieś kolory z Penpota lub Tokens Studio.

<!--i:eti-shield-check-->
## Limity i bezpieczeństwo

- Plik może mieć do 100 MB, a dokument Lolly Design do 20 000 warstw i 256 stron.
- Grafika SVG kończy się na 2000 elementów. Lolly pokazuje ostrzeżenie i pomija resztę.
- Lolly usuwa z każdego SVG skrypty, procedury obsługi zdarzeń i obce obiekty, więc żaden kod z pliku się nie uruchamia.
