# Start

Otwórz gotową pracę, zmień słowa i wyeksportuj własną wersję. Nie potrzebujesz konta.

::: try pull-quote festival-poster foyer-sign attendance-bars
:::

[Więcej przykładów](/info/examples.html) · [Zrób swój pierwszy plik krok po kroku](/info/make-something.html) · [Czym jest Lolly?](/info/what-is-lolly.html)

<!--i:eti-palette-->
## Dodaj swoją markę

lolly.tools otwiera się w [Lolly Demo](/info/lolly-demo.html), przykładowym systemie projektowym. Skonfiguruj własny, a wszystkie narzędzia użyją Twoich kolorów, czcionek i logo.

![Sekcja Colours w Lolly Design System Setup dla nowego systemu projektowego: jedna aktywna próbka, jedno pole i cała pierwsza decyzja](/t/url-shot?url=%2F%23%2Fstart%3Farea%3Dcolor&system=new-design-system&width=1440&height=740&dpi=192&waitMs=1800&format=svg&walker=1&dark=1&filename=bs-colours-new-system)

Otwórz [Lolly Design System Setup](/#/start) i zacznij od tego, co masz:

- <!--i:palette--> **Jeden kolor.** Wybierz główny kolor. Lolly tworzy z niego paletę z jasnym i ciemnym wyglądem.
- <!--i:upload--> **Plik tokenów.** **Dodaj z…** przyjmuje plik tokenów z Penpota lub Tokens Studio, SVG albo pakiet `LollyBrand`.
- <!--i:pentool--> **Gotowy projekt.** W Lolly Design wybierz **Zaimportuj projekt** i otwórz [plik Figma, Penpot, Illustrator, InDesign lub PowerPoint](/info/design-import.html#what-comes-in-from-each-app).
- <!--i:document--> **Księga znaku.** [Od księgi znaku do systemu projektowego](/info/onboard-a-brand.html) obejmuje całą identyfikację.

Możesz poprzestać na jednym kolorze. Wszystkie części opisuje [Lolly Design System Setup](/info/brand-studio.html).

::: details Zobacz, przełącz i udostępnij system projektowy
- **Aktywny system zobaczysz** w sekcji **Ustawienia → System projektowy**.
- **Przełączysz go** w sekcji **Ustawienia → Preferencje → Systemy projektowe**. Organizacja może mieć ich kilka. Możliwe układy porównują [Architektury marek](/info/brand-architectures.html).
- **Udostępnij** system projektowy jako plik `LollyBrand`. Inna osoba zaimportuje plik i dostanie te same kolory, czcionki i reguły.
- **Zarządzany system projektowy** pochodzi od Twojej organizacji i ma kłódkę. Aby go edytować, utwórz kopię.

![Karta System projektowy w Ustawieniach: aktywny system projektowy jako okładka i strony](/t/url-shot?url=%2F%23%2Fd%3Ftab%3Dbrand&width=1440&height=900&dpi=192&waitMs=1800&format=svg&walker=1&localize=1&dark=1&filename=dashboard-brand&waitSelector=%5Bdata-issue-ready%5D)
:::

::: details Dla programistów: zbuduj pakiet marki z wiersza poleceń
`ingest:brand` czyta plik `tokens.json`, folder zestawów tokenów z `$metadata.json` lub archiwum `project.penpot`.

```bash
pnpm run ingest:brand ./my-tokens.json --name acme --label "Acme" --activate
```

`--activate` rejestruje markę jako profil i buduje jej katalog. Aby użyć nowego pakietu, uruchom polecenie z `LOLLY_PROFILE=acme`. Zobacz [Konfiguracja](/info/configuration.html) i [Design Tokens](/info/design-tokens.html).
:::

<!--i:eti-folder-move-->
## Wczytaj to, co już masz

- <!--i:pentool--> **Projekty** otwierają się w Lolly Design z edytowalnym tekstem i warstwami. Wszystkie formaty wymienia [Importuj projekt](/info/design-import.html).
- <!--i:document--> **Prezentacje.** Upuść plik PowerPoint i użyj jego slajdów albo [przenieś całą prezentację do swojego systemu projektowego](/info/rebrand.html).
- <!--i:layers--> **Dane.** Wklej tabelę lub upuść plik CSV, aby wypełnić wykres, program lub zestaw biletów.

Pliki są odczytywane na Twoim urządzeniu. Strona internetowa może też [otworzyć plik w Lolly z linku](/info/url-app-links.html#open-a-file-from-a-link).

<!--i:eti-repeat-->
## Twórz wiele plików, udostępniaj i automatyzuj

Jeden plakat i cztery wiersze w arkuszu:

::: try city-brisbane city-guangzhou city-dubai city-prague
:::

- <!--i:layers--> **Zrób plik dla każdego wiersza** w [Lolly Batch](/info/batch.html#make-many-versions-of-one-design).
- <!--i:link--> **Udostępnij link**, który otwiera tę samą pracę na innym ekranie, albo [ustal, co mogą zmieniać inni](/info/create-a-tool.html).
- <!--i:download--> **Eksportuj** do druku, na ekran lub do wideo. Rozmiary i formaty opisuje [Eksport pliku](/info/exporting.html).
- <!--i:cpu--> **Automatyzuj** z [asystentem AI](/info/collaborating-with-agents.html), [wierszem poleceń](/info/cli.html) lub [MCP](/info/mcp.html).
