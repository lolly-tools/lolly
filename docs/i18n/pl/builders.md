# Lolly dla twórców

Dokumentacja techniczna - dla każdego, kto tworzy narzędzia, integruje Lolly z pipeline'em, hostuje go samodzielnie lub rozszerza platformę.

**Co masz z tego ty.** Zbuduj narzędzie raz, a prośba przestanie do ciebie wracać. Powtarzające się „możesz mi po prostu zrobić…", które zjada twoje popołudnia, staje się szablonem, który ludzie wypełniają sami - poprawnie, bez twojego udziału. Twoja praca to zwykły HTML/CSS/JS: wersjonowany, z czytelnym diffem, gotowy do przeglądu i działający na otwartym silniku bez vendor lock-in, więc pozostaje twój. Zautomatyzuj produkcyjny przebieg, a twój czas pójdzie na ciekawy problem, a nie na dziesięciotysięczny eksport.

Lolly to niezależny od platformy **silnik**, który uruchamia tę samą ścieżkę renderowania w kilku **powłokach** (webowa PWA, Tauri na desktop/mobile, CLI, TUI). Narzędzia to **dane, nie zbundlowany kod** - manifest plus szablon plus opcjonalne hooki - więc nowe narzędzia trafiają do użytkowników bez aktualizacji aplikacji. Zacznij od [Przeglądu](/info/overview.html), żeby poznać architekturę, a potem podążaj ścieżką dopasowaną do tego, co budujesz.

Nowość na platformie? **[Szybki start](/info/quickstart.html)** pozwoli ci ustawić markę i pierwszy render, zanim wejdziesz głębiej.

## Poznaj architekturę



- **[Przegląd](/info/overview.html)** - dlaczego Lolly istnieje, rozdział na silnik/powłokę/narzędzia, most zdolności (capability bridge) oraz utrwalone decyzje architektoniczne.
- **[Design Tokens](/info/design-tokens.html)** - model tokenów DTCG, w którym wyrażane są marki, i sposób, w jaki korzystają z nich narzędzia.

## Twórz narzędzia

Każda kontrolka poniżej powstała z wejścia zadeklarowanego w `tool.json`. Ty piszesz linię manifestu, host rysuje widżet, a ten sam model napędza CLI i URL.

![One declared input, one generated control: a url, a colour, a select, a number, a boolean](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D&width=1240&height=860&dpi=192&waitMs=2000&walker=1&format=svg&dark=1&css=%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A%23tool-inputs%20details%3Afirst-of-type%20%3E%20summary%3Bwait%3A500&filename=aud-manifest-controls)

**[Lolly Chart](/info/chart.html)** · [`section`](/info/tool-inputs.html)

- **[Tworzenie narzędzi](/info/authoring-tools.html)** - pełny przewodnik: manifest, szablon, style, hooki, kompozycja i publikowanie.
- **[Tworzenie zasobów](/info/authoring-assets.html)** - zasoby katalogu, poziomy (tiers), lokalizacje, palety, ikony podatne na motyw i czcionki.
- **[Host API](/info/host-api.html)** - most zdolności `HostV1`, wobec którego pisane jest każde narzędzie (jedyne API, które widzą narzędzia).
- **[Tryb URL](/info/url-mode.html)** - każdy input jako parametr URL; parametry zarezerwowane, kompaktowe kodowanie, spakowane linki.

## Uruchamiaj i integruj

- **[CLI](/info/cli.html)** - renderowanie headless; ta sama ścieżka renderowania co w GUI, sterowana przez argv `--foo=bar`.
- **[TUI](/info/tui.html)** - interaktywna powłoka terminalowa.
- **[Serwer MCP](/info/mcp.html)** - natywny endpoint, który pozwala agentowi AI odkrywać i uruchamiać narzędzia.
- **[Agenci AI](/info/ai-agents.html)** - sterowanie Lolly z poziomu modelu: URL jest API.
- **[Rozszerzenie do Chrome](/info/extension.html)** - przechwyć aktywny URL jako zasób wielokrotnego użytku.

## Wdrażaj i utrzymuj

- **[Przewodnik budowania](/info/build-guide.html)** - buduj każdy cel: CLI, TUI, desktop, mobile.
- **[Wdrożenie](/info/deployment.html)** - aplikacja webowa, aplikacje i usługi backendowe; gdzie działa każdy element.
- **[Konfiguracja](/info/configuration.html)** - profile, paczki marek, bramkowanie zdolności (capability gating), flagi funkcji i walidacja katalogu.

## Zaufanie i dane

**[Content Credentials](/info/creative-rights.html)** · [Lolly Verify](/#/verify)

- **[Tożsamość Content Credentials](/info/content-credentials-identity.html)** - podpisywanie wydawane przez CA dla C2PA na urządzeniu; kontrakty silnika i runbook operatora.
- **[Transfer danych](/info/data-transfer.html)** - pakiet `lolly-backup`: koperta, integralność i gwarancje między powłokami.
- **[O projekcie](/info/about.html)** - projekt, jego granice licencyjne i repozytorium.
