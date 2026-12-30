# Jak Lolly funguje

Nástroj Lolly obsahuje pravidla pro jeden druh souboru: rozvržení, písmo, barvy a části, které ostatní smějí měnit. Ty, kolega, skript nebo AI agent vyplníte pole a každý soubor tato pravidla dodrží.

<!--i:eti-repeat-->
## Jeden nástroj, tvá pravidla, mnoho souborů

Nástroj nastavíš jednou. Každý soubor pak má stejné písmo, barvy a mezery, od jedné karty až po tabulku plnou řádků v tuctu jazyků.

![Nástroj Wordmark se slovem Form v textovém poli a hotový růžový nápis vedle ovládání](/info/shots/aud-rules-in-the-tool.svg)

Kdo vytváří stý soubor, píše už jen slova, takže je toho méně ke kontrole.

<!--i:eti-users-->
## Kdo s nástrojem pracuje

Na jedné kartičce pro kampaň pracují tři role v organizaci.

![Designér jednou nastaví pravidla v nástroji; vývojář ho spouští ze skriptu a kdokoli může vyplnit jeho pole; oběma způsoby vznikají hotové soubory](/info/diagrams/concepts/asset-relay.svg)

::: timeline
- <!--i:pentool--> **Designér určí pravidla.** Rozvrhne kartu v Lolly Design v písmu a barvách značky a pak vybere, která pole zůstanou otevřená. Udělá to jednou.
- <!--i:code--> **Vývojář nástroj rozšíří.** Stejný nástroj běží v nočním skriptu přes příkazový řádek. Každé ráno je připravený nový graf nebo nová jazyková verze.
- <!--i:people--> **Vyplnit ho může kdokoli.** Obchodník v letadle, bez sítě a bez výtvarného školení, otevře nástroj a vytvoří kartu na zítřejší schůzku.
:::

Nový graf od vývojáře je vykreslení jako toto, vytvořené z datového řetězce a několika nastavení:

![Skládaný plošný graf s nadpisem, tři řady v chladných barvách, s osami, legendou a názvem](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3FchartType%3Darea%26stackMode%3Dstacked%26palette%3Dcool%26heading%3DProduct%2520mix%2520by%2520quarter%26full&width=1440&height=900&dpi=192&waitMs=2600&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-lifecycle-chart)

<!--i:eti-train-->
## Čtyři cesty k souboru

Každá cesta používá stejný engine se stejným nástrojem, takže soubor vytvořený skriptem odpovídá tomu, který vidíš v náhledu aplikace.

Každý ovládací prvek níže vznikl z deklarovaného vstupu v `tool.json`. Řádek manifestu napíšeš ty, widget nakreslí host a stejný model pohání i CLI a URL.

- <!--i:people--> **V aplikaci, po jednom.** Otevři nástroj, vyplň pole a stiskni **Export**. Provede tě tím [Vytvoř svůj první soubor](/info/make-something.html).
- <!--i:layers--> **V aplikaci, hromadně.** [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) (`#/batch`) přijme vloženou nebo importovanou tabulku a vykreslí jeden hotový soubor pro každý řádek.
- <!--i:cpu--> **Ze skriptu nebo agentem AI.** [CLI](/info/cli.html) spouští nástroj bez okna a [MCP server](/info/mcp.html) umožní agentovi nástroje najít a spouštět. Odkaz na nástroj obsahuje i jeho vstupy.
- <!--i:server--> **Přes server tvé organizace.** [Lolly Work](/info/organisation.html) vykresluje na serveru podle přihlašování a pravidel nástrojů tvé organizace, uchovává úlohy, ve kterých může pokračovat, a drží výstup ke stažení nebo schválenému doručení.

Kterou cestu může úloha použít, závisí na formátech nástroje a možnostech hostitelského prostředí. Některé formáty potřebují prohlížeč, takže je příkazový řádek předá prohlížečové vrstvě. [Vykreslování pomocí CLI](/info/cli-rendering.html) uvádí, kde se jednotlivé formáty vykreslují.

<!--i:eti-monitor-->
## Co běží kde

Tvorba, úpravy a export běží na tvém zařízení, bez účtu. Funkce, která potřebuje server, třeba Sync nebo odeslání souboru do připojené služby, se připojí jen tehdy, když ji použiješ. S Lolly Work používají sdílené projekty, živé týmové úpravy, schvalování a serverové úlohy server tvé organizace. [Co běží kde](/info/compare.html#what-runs-where) staví obě části vedle sebe.

<!--i:eti-graduation-cap-->
## Čti dál

- [Vytvoř svůj první soubor](/info/make-something.html), pokud si to chceš hned vyzkoušet.
- [Začínáme](/info/quickstart.html), pokud chceš přidat vlastní designový systém.
- [Automatizace](/info/builders.html), pro příkazový řádek, odkazy a agenty.
- [Architektura Lolly](/info/overview.html), pro přispěvatele: engine, aplikační rozhraní a pravidla, která je spojují.
