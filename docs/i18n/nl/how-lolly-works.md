# Hoe Lolly werkt

Een Lolly-tool bevat de regels voor één soort bestand: de lay-out, de typografie, de kleuren en welke onderdelen anderen mogen wijzigen. Jij, een collega, een script of een AI-agent vult de velden in, en elk bestand volgt die regels.

<!--i:eti-repeat-->
## Eén tool, jouw regels, veel bestanden

Stel de tool één keer in. Elk bestand krijgt dan dezelfde letter, kleur en witruimte, van één kaart tot een spreadsheet vol rijen in een tiental talen.

![De tool Wordmark met Form getypt in het tekstvak en het voltooide roze woordmerk naast de bediening](/info/shots/aud-rules-in-the-tool.svg)

Wie het honderdste bestand maakt, typt alleen de tekst, dus er is minder te controleren.

<!--i:eti-users-->
## Wie met een tool werkt

Drie rollen binnen een organisatie werken aan één campagnekaart.

![Een ontwerper legt de regels eenmalig vast in een tool; een ontwikkelaar voert hem uit via een script en iedereen kan de velden invullen; beide leveren afgeronde bestanden op](/info/diagrams/concepts/asset-relay.svg)

::: timeline
- <!--i:pentool--> **Een ontwerper bepaalt de regels.** Die maakt de kaart op in Lolly Design met de letters en kleuren van het merk en kiest daarna welke velden open blijven. Dat hoeft maar één keer.
- <!--i:code--> **Een ontwikkelaar schaalt de tool op.** Dezelfde tool draait via de opdrachtregel in een nachtelijk script. Elke ochtend staat er een nieuwe grafiek of taalversie klaar.
- <!--i:people--> **Iedereen kan de tool invullen.** Een verkoper in het vliegtuig, zonder netwerk en zonder ontwerpopleiding, opent de tool en maakt de kaart voor de afspraak van morgen.
:::

Het actuele diagram van de ontwikkelaar is een render zoals deze, gemaakt met een gegevensstring en een paar instellingen:

![Een gestapeld vlakdiagram met titel, drie reeksen in een koel palet, assen en een legenda](/t/url-shot?url=%2F%23%2Ftool%2Fchart%3FchartType%3Darea%26stackMode%3Dstacked%26palette%3Dcool%26heading%3DProduct%2520mix%2520by%2520quarter%26full&width=1440&height=900&dpi=192&waitMs=2600&walker=1&format=svg&cropSelector=%23tool-canvas&dark=1&filename=ov2-lifecycle-chart)

<!--i:eti-train-->
## Vier routes naar een bestand

Elke route gebruikt dezelfde engine met dezelfde tool, dus het bestand dat een script maakt, komt overeen met het voorbeeld dat je in de app ziet.

Elk besturingselement hieronder is gegenereerd uit een gedeclareerde input in `tool.json`. Jij schrijft de manifest-regel, de host tekent de widget, en hetzelfde model stuurt de CLI en de URL.

- <!--i:people--> **In de app, één voor één.** Open een tool, vul de velden in en druk op **Exporteren**. [Je eerste bestand maken](/info/make-something.html) loopt een voorbeeld met je door.
- <!--i:layers--> **In de app, veel tegelijk.** [Lolly Batch](/info/batch.html#make-many-versions-of-one-design) (`#/batch`) neemt een geplakte of geïmporteerde tabel en rendert één kant-en-klaar bestand per rij.
- <!--i:cpu--> **Vanuit een script of een AI-agent.** De [CLI](/info/cli.html) draait een tool zonder scherm, en via de [MCP-server](/info/mcp.html) kan een agent tools vinden en uitvoeren. Een link naar een tool bevat ook de invoer.
- <!--i:server--> **Via de server van je organisatie.** [Lolly Work](/info/organisation.html) rendert op de server volgens het aanmeld- en toolbeleid van je organisatie, bewaart taken die het kan hervatten en houdt de uitvoer klaar om te downloaden of na goedkeuring te leveren.

Welke route een taak kan gebruiken, hangt af van de formaten van de tool en de mogelijkheden van de host. Sommige formaten hebben een browser nodig, dus de opdrachtregel draagt ze over aan een browserlaag. [Renderen met de CLI](/info/cli-rendering.html) vermeldt welke formaten waar worden gerenderd.

<!--i:eti-monitor-->
## Wat waar draait

Maken, bewerken en exporteren gebeurt op je apparaat, zonder account. Een functie die een server nodig heeft, zoals Sync of een bestand naar een gekoppelde dienst sturen, maakt pas verbinding als je die functie gebruikt. Met Lolly Work gebruiken gedeelde projecten, live teambewerking, goedkeuringen en servertaken de server van je organisatie. [Wat waar draait](/info/compare.html#what-runs-where) zet de twee onderdelen naast elkaar.

<!--i:eti-graduation-cap-->
## Verder lezen

- [Je eerste bestand maken](/info/make-something.html), om het nu te proberen.
- [Beginnen](/info/quickstart.html), om je eigen design system toe te voegen.
- [Automatiseren](/info/builders.html), voor de opdrachtregel, links en agents.
- [De architectuur van Lolly](/info/overview.html), voor bijdragers: de engine, de shells en de regels die ze samenhouden.
