# Lolly pro vývojáře

Technická dokumentace - pro každého, kdo vytváří nástroje, integruje Lolly do pipeline, provozuje si ji sám, nebo rozšiřuje platformu.

**Co z toho máš ty.** Nástroj postavíš jednou a požadavek se k tobě už nevrací. Opakující se „mohl bys mi prosím udělat…“, které ti sežere celá odpoledne, se změní v šablonu, kterou si lidé vyplní sami - správně, a bez tebe v tom. Tvoje práce je čisté HTML/CSS/JS: verzované, diffovatelné, recenzovatelné a běžící na otevřeném enginu bez vendor lock-inu, takže ti zůstává. Zautomatizuj produkční běh a tvůj čas půjde na zajímavý problém, ne na desetitisící export.

Lolly je platformově nezávislý **engine**, který spouští stejnou vykreslovací cestu napříč několika **shelly** (web PWA, Tauri desktop/mobile, CLI, TUI). Nástroje jsou **data, ne zabalený kód** - manifest plus šablona plus volitelné hooky - takže nové nástroje se nasazují bez aktualizace aplikace. Začni [Přehledem](/info/overview.html) pro architekturu, pak se vydej cestou, která odpovídá tomu, co stavíš.

Jsi na platformě nový? **[Rychlý start](/info/quickstart.html)** ti připraví brand a první render dřív, než se pustíš do hloubky.

## Pochop architekturu



- **[Přehled](/info/overview.html)** - proč Lolly existuje, rozdělení na engine/shell/nástroje, capability bridge a ustálená architektonická rozhodnutí.
- **[Designové tokeny](/info/design-tokens.html)** - DTCG tokenový model, ve kterém se vyjadřují brandy, a jak je nástroje využívají.

## Vytvářej nástroje

Každý ovládací prvek níže vznikl z deklarovaného vstupu v `tool.json`. Řádek manifestu napíšeš ty, widget nakreslí host a stejný model pohání i CLI a URL.

![One declared input, one generated control: a url, a colour, a select, a number, a boolean](/t/url-shot?url=%2F%23%2Ftool%2Fwayfinding-signage%3Fkind%3Droom%26size%3Da3land%26heading%3DStudio%2520B%26roomNumber%3D03%26roomDetail%3DSound%2520check%2520until%252016.00%26eventName%3DForm%26signLook%3Datelier%26ground%3Dtint%26_themes%3D%257B%2522%2522%253A%2522light%2522%252C%2522colourway%2522%253A%2522midnight%2522%257D&width=1240&height=860&dpi=192&waitMs=2000&walker=1&format=svg&dark=1&css=%23emoji-section%2C%23sidebar-utils%7Bdisplay%3Anone%21important%7D.stage-kit%2C.stage-nav%2C.edge-dock-collapse%2C.panel-grip%2C.history-controls%2C.tool-search-btn%7Bdisplay%3Anone%21important%7D&drive=click%3A%23tool-inputs%20details%3Afirst-of-type%20%3E%20summary%3Bwait%3A500&filename=aud-manifest-controls)

**[Lolly Chart](/info/chart.html)** · [`section`](/info/tool-inputs.html)

- **[Tvorba nástrojů](/info/authoring-tools.html)** - kompletní průvodce: manifest, šablona, styly, hooky, kompozice a publikování.
- **[Tvorba assetů](/info/authoring-assets.html)** - assety v katalogu, úrovně, lokalizace, palety, tématizovatelné ikony a fonty.
- **[Host API](/info/host-api.html)** - `HostV1` capability bridge, proti kterému je napsaný každý nástroj (jediné API, které nástroje vidí).
- **[Režim URL](/info/url-mode.html)** - každý vstup jako URL parametr; rezervované parametry, kompaktní kódování, sbalené odkazy.

## Spouštěj a integruj

- **[CLI](/info/cli.html)** - headless rendering; stejná vykreslovací cesta jako GUI, řízená pomocí `--foo=bar` argv.
- **[TUI](/info/tui.html)** - interaktivní terminálový shell.
- **[MCP server](/info/mcp.html)** - nativní endpoint, který umožňuje AI agentovi objevovat a spouštět nástroje.
- **[AI agenti](/info/ai-agents.html)** - ovládání Lolly z modelu: URL je API.
- **[Rozšíření pro Chrome](/info/extension.html)** - zachyť živé URL jako znovupoužitelný asset.

## Nasaď a provozuj

- **[Průvodce sestavením](/info/build-guide.html)** - sestav každý cíl: CLI, TUI, desktop, mobile.
- **[Nasazení](/info/deployment.html)** - webová aplikace, aplikace a backendové služby; kde každá část běží.
- **[Konfigurace](/info/configuration.html)** - profily, brand packy, capability gating, feature flagy a validace katalogu.

## Důvěra a data

**[Content Credentials](/info/creative-rights.html)** · [Lolly Verify](/#/verify)

- **[Identita Content Credentials](/info/content-credentials-identity.html)** - podepisování C2PA vydávané certifikační autoritou (CA) přímo na zařízení; kontrakty enginu a provozní runbook.
- **[Přenos dat](/info/data-transfer.html)** - `lolly-backup` balíček: obálka, integrita a garance napříč shelly.
- **[O projektu](/info/about.html)** - projekt, hranice licence a repozitář.
